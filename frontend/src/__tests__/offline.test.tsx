import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

// Real client (no mocks) against a tiny API whose connection can be cut.
vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCKS', 'false')
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api/v1')
})

const SLOW = { timeout: 5000 }
const user = {
  id: 'u1', email: 'aisha@york.ca', name: 'Aisha Khan', city: 'Toronto', role: 'USER', locale: 'en',
  onboarding_done: true, referral_code: 'AISHA001', tier: 'FREE',
  plan: { tier: 'FREE', status: 'ACTIVE', current_period_end: null, is_plus: false, cancel_at_period_end: false },
}
const lesson = {
  id: 'l1', slug: 'credit-scores-101', module: 1, sort_order: 1, read_minutes: 3, completed: false, quiz_score: null,
  title_key: 'lesson.credit-scores-101.title', summary_key: 'lesson.credit-scores-101.summary',
}

let network: 'up' | 'down' | 'refused'
let done: Record<string, boolean>
let patches: string[]
let credit: number
let onboarded: boolean

function item(id: string, title: string, sort_order: number) {
  return {
    id, slug: id, title_key: title, desc_key: `${title} help`, why_order_key: null, linked_lesson_slug: null,
    est_minutes: 10, sort_order, milestone: 'WEEK_1', completed: Boolean(done[id]), completed_at: null, notes: null,
  }
}

function api(url: string, init?: RequestInit): Response {
  const path = new URL(url).pathname.replace('/api/v1', '')
  if (path === '/auth/refresh') {
    return network === 'refused'
      ? Response.json({ detail: { code: 'INVALID_REFRESH_TOKEN', message: 'no' } }, { status: 401 })
      : Response.json({ access_token: 'a', token_type: 'bearer', expires_in: 900, user: { ...user, onboarding_done: onboarded } })
  }
  if (path === '/profile') return Response.json(user)
  if (path === '/checklist') {
    const items = [item('sin', 'Get a SIN', 1), item('bank', 'Open an account', 2)]
    const completed = items.filter((i) => i.completed).length
    return Response.json({
      milestones: [{ milestone: 'WEEK_1', items, completed, total: 2, percent: completed * 50 }],
      focus_milestone: 'WEEK_1', completed, total: 2, overall_percent: completed * 50,
    })
  }
  if (path.startsWith('/checklist/')) {
    const id = path.split('/')[2]
    patches.push(id)
    done[id] = (JSON.parse(init!.body as string) as { completed: boolean }).completed
    return Response.json({})
  }
  if (path === '/lessons') {
    return Response.json({ completed: 0, total: 1, modules: [{ module: 1, title_key: 'Module', lessons: [lesson] }] })
  }
  if (path === '/lessons/credit-scores-101') {
    return Response.json({
      ...lesson, content_key: 'lesson.credit-scores-101.content',
      quiz: [{ id: 'q1', prompt_key: 'Prompt', options: [{ id: 'a', label_key: 'Answer A' }] }],
    })
  }
  if (path.startsWith('/credit')) credit++
  return Response.json({ detail: { code: 'NOT_FOUND', message: 'x' } }, { status: 404 })
}

/** A fresh page load: new module state, same browser storage. */
async function load(path: string) {
  vi.resetModules()
  window.history.pushState({}, '', path)
  const { default: App } = await import('@/App')
  await import('@/lib/i18n')
  return render(<App />)
}

const savedCopy = () => JSON.parse(localStorage.getItem('landed.offline') ?? 'null')

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('landed.locale', 'en')
  network = 'up'
  done = {}
  patches = []
  credit = 0
  onboarded = true
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (network === 'down') throw new TypeError('Failed to fetch')
    return api(url, init)
  }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  window.history.pushState({}, '', '/')
})

describe('offline mode (#71)', () => {
  it('opens the checklist without a connection, keeps ticks and sends them on reconnect', async () => {
    const first = await load('/checklist')
    expect(await screen.findByRole('checkbox', { name: 'Get a SIN' }, SLOW)).not.toBeChecked()
    first.unmount()

    network = 'down'
    const second = await load('/checklist')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Get a SIN' }, SLOW))
    expect(screen.getByText(/You're offline/)).toBeInTheDocument()
    await waitFor(() => expect(savedCopy().pending).toEqual({ sin: true }))
    expect(patches).toEqual([])
    second.unmount()

    // The tick survives another offline start.
    await load('/checklist')
    expect(await screen.findByRole('checkbox', { name: 'Get a SIN' }, SLOW)).toBeChecked()

    network = 'up'
    act(() => void window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(patches).toEqual(['sin']))
    await waitFor(() => expect(screen.queryByText(/You're offline/)).not.toBeInTheDocument())
    expect(savedCopy().pending).toEqual({})
    expect(screen.getByRole('checkbox', { name: 'Get a SIN' })).toBeChecked()
  }, 20_000)

  it('opens a saved lesson and holds the quiz until reconnecting', async () => {
    const first = await load('/learn/credit-scores-101')
    await screen.findByRole('heading', { level: 1, name: 'Canadian Credit Scores 101' }, SLOW)
    first.unmount()

    network = 'down'
    await load('/learn/credit-scores-101')
    await screen.findByRole('heading', { level: 1, name: 'Canadian Credit Scores 101' }, SLOW)
    await userEvent.click(screen.getByRole('radio', { name: 'Answer A' }))
    expect(screen.getByRole('button', { name: 'Submit answers' })).toBeDisabled()
    expect(screen.getByText(/Connect to the internet to submit/)).toBeInTheDocument()
  }, 20_000)

  it('removes the copy when the session is refused on reconnect', async () => {
    const first = await load('/checklist')
    await screen.findByRole('checkbox', { name: 'Get a SIN' }, SLOW)
    first.unmount()
    network = 'down'
    await load('/checklist')
    await screen.findByRole('checkbox', { name: 'Get a SIN' }, SLOW)

    network = 'refused'
    act(() => void window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(window.location.pathname).toBe('/login'), SLOW)
    expect(savedCopy()).toBeNull()
  }, 20_000)

  it('remembers that onboarding was finished', async () => {
    const { AuthProvider } = await import('@/components/auth/AuthProvider')
    const { useAuth } = await import('@/hooks/useAuth')
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query')
    onboarded = false
    localStorage.setItem('landed.session', '1')
    window.history.pushState({}, '', '/dashboard')
    function Finish() {
      const { user: current, updateProfile } = useAuth()
      return current ? <button onClick={() => void updateProfile({ onboarding_done: true })}>finish</button> : null
    }
    render(<QueryClientProvider client={new QueryClient()}><AuthProvider><Finish /></AuthProvider></QueryClientProvider>)
    await userEvent.click(await screen.findByRole('button', { name: 'finish' }, SLOW))
    await waitFor(() => expect(savedCopy().user.onboarding_done).toBe(true))
  }, 20_000)

  it('stores no contact details or money data, and nothing after 30 days or for another user', async () => {
    const first = await load('/credit')
    await waitFor(() => expect(credit).toBeGreaterThan(0), SLOW)
    first.unmount()
    const raw = localStorage.getItem('landed.offline')!
    expect(raw).not.toMatch(/aisha@york\.ca|Toronto|credit_accounts|NOT_FOUND/)

    const { openOfflineCopy } = await import('@/lib/offline')
    localStorage.setItem('landed.offline', JSON.stringify({ ...savedCopy(), pending: { sin: true } }))
    openOfflineCopy({ ...user, id: 'u2' } as never)
    expect(savedCopy()).toMatchObject({ user: { id: 'u2' }, pending: {} })
    expect(savedCopy().checklist).toBeUndefined()

    localStorage.setItem('landed.offline', JSON.stringify({ ...savedCopy(), savedAt: Date.now() - 31 * 864e5 }))
    network = 'down'
    await load('/checklist')
    await waitFor(() => expect(window.location.pathname).toBe('/login'), SLOW)
  }, 20_000)
})
