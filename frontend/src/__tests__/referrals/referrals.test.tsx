import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, setAccessToken } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { db } from '@/lib/mock/db'
import { addMockReferral } from '@/lib/mock/billing'
import type { AppUser } from '@/types/models'
import { SLOW, SLOW_TEST, holdGet, registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)
afterEach(() => vi.restoreAllMocks())

async function aisha() {
  const res = await registerAisha(true)
  setAccessToken(null)
  return res.user as AppUser
}

describe('referrals page', () => {
  it('shows the empty state with the code, link and a WhatsApp share link', async () => {
    const me = await aisha()
    renderAppAt('/referrals')
    expect(await screen.findByRole('heading', { level: 1, name: 'Referrals' })).toBeInTheDocument()
    expect(await screen.findByTestId('referrals-empty')).toHaveTextContent('No referrals yet')
    expect(screen.getByText(me.referral_code)).toBeInTheDocument()
    const link = `${window.location.origin}/signup?ref=${me.referral_code}`
    expect(screen.getByText(link)).toBeInTheDocument()
    const wa = screen.getByRole('link', { name: /Share on WhatsApp/ })
    expect(wa).toHaveAttribute('target', '_blank')
    expect(wa.getAttribute('rel')).toContain('noopener')
    const href = wa.getAttribute('href') as string
    expect(href.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(href)).toContain(link)
  })

  it('copies the link and announces it in a live region', async () => {
    const user = userEvent.setup()
    const me = await aisha()
    renderAppAt('/referrals')
    await user.click(await screen.findByRole('button', { name: 'Copy link' }))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/signup?ref=${me.referral_code}`)
    expect(screen.getByText('Copied')).toHaveAttribute('aria-live', 'polite')
  })

  it('lists referrals with status badges and stats', async () => {
    const me = await aisha()
    addMockReferral(me.id, 'Priya S.', 'PENDING')
    addMockReferral(me.id, 'Omar H.', 'QUALIFIED')
    addMockReferral(me.id, 'Lena K.', 'REWARDED')
    renderAppAt('/referrals')
    const list = within(await screen.findByRole('region', { name: 'Your referrals' }))
    expect(list.getAllByRole('listitem')).toHaveLength(3)
    expect(list.getByText('Pending')).toBeInTheDocument()
    expect(list.getByText('Qualified')).toBeInTheDocument()
    expect(list.getByText('Rewarded')).toBeInTheDocument()
    expect(list.getByText('Priya S.')).toBeInTheDocument()
    const stats = within(screen.getByLabelText('Your referral totals'))
    expect(stats.getByText('Friends invited').previousSibling).toHaveTextContent('3')
  })

  it('rewards both people when a referee redeems Campus Pass (D3)', async () => {
    const me = await aisha()
    const other = await api.post<{ user: AppUser; access_token: string }>('/auth/register', { email: 'b@x.ca', password: 'correct-horse', name: 'Bilal Rahman' }, { auth: false })
    addMockReferral(me.id, 'Bilal R.', 'PENDING', other.user.id)
    setAccessToken(other.access_token)
    await api.post('/billing/campus-pass', { code: 'SENECA-5JZC-V8EK' })
    expect(db.users[me.id].user.plan.tier).toBe('PLUS')
    await api.post('/auth/login', { email: 'aisha@york.ca', password: 'correct-horse' }, { auth: false })
    setAccessToken(null)
    renderAppAt('/referrals')
    expect(await screen.findByText('Rewarded')).toBeInTheDocument()
  })

  it('shows an error with retry, then recovers', async () => {
    const user = userEvent.setup()
    await aisha()
    const real = api.get.bind(api)
    const spy = vi.spyOn(api, 'get').mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'))
    renderAppAt('/referrals')
    const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
    expect(alert).toHaveTextContent('could not load')
    spy.mockImplementation(real)
    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByTestId('referrals-empty')).toBeInTheDocument()
  })

  it('shows a loading status first', async () => {
    await aisha()
    const hold = holdGet('/referrals')
    renderAppAt('/referrals')
    expect(await screen.findByText('Loading referrals', {}, SLOW)).toBeInTheDocument()
    hold.release()
    expect(await screen.findByTestId('referrals-empty', {}, SLOW)).toBeInTheDocument()
  }, SLOW_TEST)

  it('renders right-to-left in Farsi', async () => {
    await aisha()
    await act(() => i18n.changeLanguage('fa'))
    renderAppAt('/referrals')
    expect(await screen.findByRole('heading', { level: 1, name: 'معرفی‌ها' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
    await waitFor(() => expect(screen.getByRole('link', { name: /اشتراک در واتس‌اپ/ })).toBeInTheDocument())
  })
})
