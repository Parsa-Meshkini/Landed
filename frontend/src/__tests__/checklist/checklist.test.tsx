import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import type { ChecklistItem, ChecklistResponse } from '@/types/models'
import { SLOW, SLOW_TEST, holdGet, registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(async () => {
  await resetWorld()
  await registerAisha(true)
})
afterEach(() => vi.restoreAllMocks())

const find = (data: ChecklistResponse, slug: string) =>
  data.milestones.flatMap((m) => m.items).find((i) => i.slug === slug) as ChecklistItem

describe('mock checklist backend', () => {
  it('returns five milestones in order with totals and percents', async () => {
    const data = await api.get<ChecklistResponse>('/checklist')
    expect(data.milestones.map((m) => m.milestone)).toEqual([
      'PRE_ARRIVAL', 'WEEK_1', 'TERM_START', 'APARTMENT_HUNT', 'FIRST_TAX',
    ])
    // Aisha has no newcomer_status: the audience-limited items are hidden.
    expect(data.total).toBe(18)
    expect(data.completed).toBe(0)
    expect(data.overall_percent).toBe(0)
  })

  it('persists a toggle, sets completed_at, rounds percents half-up, and keeps notes', async () => {
    const before = await api.get<ChecklistResponse>('/checklist')
    const id = find(before, 'gather-documents').id
    const item = await api.patch<ChecklistItem>(`/checklist/${id}`, { completed: true, notes: 'in the blue folder' })
    expect(item.completed).toBe(true)
    expect(item.completed_at).not.toBeNull()
    expect(item.notes).toBe('in the blue folder')
    const after = await api.get<ChecklistResponse>('/checklist')
    expect(after.completed).toBe(1)
    expect(after.overall_percent).toBe(6) // 1/18 = 5.55 -> 6
    expect(after.milestones[0]).toMatchObject({ completed: 1, total: 3, percent: 33 })
    const undone = await api.patch<ChecklistItem>(`/checklist/${id}`, { completed: false })
    expect(undone.completed_at).toBeNull()
    expect(undone.notes).toBe('in the blue folder')
  })

  it('answers 404 CHECKLIST_ITEM_NOT_FOUND for an unknown id', async () => {
    await expect(api.patch('/checklist/nope', { completed: true })).rejects.toMatchObject({
      status: 404,
      code: 'CHECKLIST_ITEM_NOT_FOUND',
    })
    expect(ApiError).toBeDefined()
  })

  it('shows student-only items to international students', async () => {
    await api.patch('/profile', { newcomer_status: 'international_student' })
    const data = await api.get<ChecklistResponse>('/checklist')
    expect(find(data, 'confirm-student-tax-slips')).toBeDefined()
    expect(data.total).toBe(19)
  })
})

describe('checklist page', () => {
  it('shows a loading status, then milestones with items', async () => {
    const hold = holdGet('/checklist')
    renderAppAt('/checklist')
    expect(await screen.findByText('Loading your checklist', {}, SLOW)).toBeInTheDocument()
    hold.release()
    expect(await screen.findByRole('heading', { name: 'Before Arrival: Plan' }, SLOW)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Milestones' })).toBeInTheDocument()
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThanOrEqual(6)
  }, SLOW_TEST)

  it('opens the milestone from the URL and updates it when selecting another', async () => {
    const user = userEvent.setup()
    renderAppAt('/checklist?milestone=APARTMENT_HUNT')
    expect(await screen.findByRole('checkbox', { name: 'Understand Ontario tenant rights' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /First Tax Season/ }))
    expect(await screen.findByRole('checkbox', { name: 'File your first tax return' })).toBeInTheDocument()
    expect(window.location.search).toBe('?milestone=FIRST_TAX')
  })

  it('renders why-order, lesson and partner links, and never asks for a SIN', async () => {
    renderAppAt('/checklist?milestone=WEEK_1')
    const sin = await screen.findByRole('checkbox', { name: 'Get your SIN at Service Canada' })
    const row = sin.closest('li') as HTMLElement
    expect(within(row).getByText('Why this order matters')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: /Read the lesson/ })).toHaveAttribute('href', '/learn/guide/sin-and-cra-basics')
    expect(within(row).queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    const bank = (await screen.findByRole('checkbox', { name: 'Open a Canadian chequing account' })).closest('li') as HTMLElement
    expect(within(bank).getByRole('link', { name: /Compare banks/ })).toHaveAttribute('href', '/partners?category=BANK')
    const phone = screen.getByRole('checkbox', { name: 'Get a Canadian phone plan' }).closest('li') as HTMLElement
    expect(within(phone).getByRole('link', { name: /phone plans/ })).toHaveAttribute('href', '/partners?category=TELECOM')
  })

  it('omits the callout when why_order_key is null', async () => {
    renderAppAt('/checklist?milestone=FIRST_TAX')
    const row = (await screen.findByRole('checkbox', { name: 'Refer a friend to Landed' })).closest('li') as HTMLElement
    expect(within(row).queryByText('Why this order matters')).toBeNull()
  })

  it('links rental items to landlord partners', async () => {
    renderAppAt('/checklist?milestone=APARTMENT_HUNT')
    const row = (await screen.findByRole('checkbox', { name: 'Build your rental dossier' })).closest('li') as HTMLElement
    expect(within(row).getByRole('link', { name: /rental help/ })).toHaveAttribute('href', '/partners?category=LANDLORD')
  })

  it('toggles optimistically and persists', async () => {
    const user = userEvent.setup()
    renderAppAt('/checklist?milestone=PRE_ARRIVAL')
    const box = await screen.findByRole('checkbox', { name: 'Gather your key documents' })
    await user.click(box)
    expect(box).toBeChecked()
    await waitFor(() => expect(screen.getByText('1 of 18 done')).toBeInTheDocument())
    const data = await api.get<ChecklistResponse>('/checklist')
    expect(data.completed).toBe(1)
  })

  it('rolls back and shows an error when saving fails', async () => {
    const user = userEvent.setup()
    renderAppAt('/checklist?milestone=PRE_ARRIVAL')
    const box = await screen.findByRole('checkbox', { name: 'Gather your key documents' })
    vi.spyOn(api, 'patch').mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'boom'))
    await user.click(box)
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save that change')
    await waitFor(() => expect(box).not.toBeChecked())
    expect(screen.getByText('0 of 18 done')).toBeInTheDocument()
  })

  it('shows an error with Retry when loading fails', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'get').mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'boom'))
    renderAppAt('/checklist')
    // The app's query client retries once after a 1s delay, so allow longer than findBy's 1s default.
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent('could not load your checklist')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Before Arrival: Plan' })).toBeInTheDocument()
  })

  it('renders right-to-left in Farsi', async () => {
    renderAppAt('/checklist')
    await screen.findByRole('heading', { name: /Before Arrival/ })
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(await screen.findByRole('navigation', { name: 'مرحله‌ها' })).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0)
  })

  it('uses the accordion on narrow screens', async () => {
    const mql = { matches: false, media: '', addEventListener: () => {}, removeEventListener: () => {} }
    vi.stubGlobal('matchMedia', () => mql)
    const user = userEvent.setup()
    renderAppAt('/checklist?milestone=WEEK_1')
    expect(await screen.findByRole('checkbox', { name: 'Get your SIN at Service Canada' })).toBeInTheDocument()
    const week1 = () => screen.getByRole('button', { name: /Week 1/ })
    expect(week1()).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('button', { name: /Term Start/ }))
    expect(await screen.findByRole('checkbox', { name: 'Complete the Credit 101 lesson' })).toBeInTheDocument()
    expect(week1()).toHaveAttribute('aria-expanded', 'false')
    vi.unstubAllGlobals()
  })
})
