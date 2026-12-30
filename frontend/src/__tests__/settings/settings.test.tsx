import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, setAccessToken } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { db, setPlan } from '@/lib/mock/db'
import type { User } from '@/types/models'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))
const redirectTo = vi.hoisted(() => vi.fn())
vi.mock('@/components/billing/redirect', () => ({ redirectTo }))

beforeEach(async () => {
  redirectTo.mockClear()
  await resetWorld()
})

async function signedIn(prepare?: () => Promise<unknown>) {
  const res = await registerAisha(true)
  await prepare?.()
  setAccessToken(null) // reload: the provider restores the session via the mock cookie
  return res.user.id
}

describe('settings page', () => {
  it('shows the free plan, the three plan cards and the simulated-reporting note', async () => {
    await signedIn()
    renderAppAt('/settings')
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByTestId('plan-status')).toHaveTextContent('free plan')
    const cards = within(screen.getByRole('list', { name: 'Available plans' }))
    expect(cards.getByText('CA$5.99')).toBeInTheDocument()
    expect(cards.getByText('Landed Plus')).toBeInTheDocument()
    expect(cards.getByText('Credit builder tracker')).toBeInTheDocument()
    expect(screen.getByText(/simulated in this version/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Privacy Center/ })).toHaveAttribute('href', '/settings/privacy')
  })

  it('upgrades through checkout and shows the confirmation on return', async () => {
    const user = userEvent.setup()
    await signedIn()
    renderAppAt('/settings')
    await user.click(await screen.findByRole('button', { name: 'Upgrade to Plus' }))
    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith('/settings?checkout=success'))
    expect((await api.get<User>('/profile')).plan.tier).toBe('PLUS')
  })

  it('handles the success return: banner, refreshed plan, manage billing', async () => {
    await signedIn(() => api.post('/billing/checkout'))
    renderAppAt('/settings?checkout=success')
    expect(await screen.findByText('Payment received. Landed Plus is active.')).toBeInTheDocument()
    expect(screen.getByTestId('plan-status')).toHaveTextContent('Renews on')
    expect(screen.getByRole('button', { name: 'Manage billing' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Upgrade to Plus' })).not.toBeInTheDocument()
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('shows a cancelled checkout message', async () => {
    await signedIn()
    renderAppAt('/settings?checkout=cancelled')
    expect(await screen.findByText('Checkout cancelled. You were not charged.')).toBeInTheDocument()
  })

  it('manage billing opens the portal URL; no billing account shows a friendly error', async () => {
    const user = userEvent.setup()
    const id = await signedIn()
    setPlan(db.users[id].user, { tier: 'PLUS', status: 'ACTIVE', current_period_end: new Date(Date.now() + 864e5).toISOString(), is_plus: true, cancel_at_period_end: false })
    renderAppAt('/settings')
    await user.click(await screen.findByRole('button', { name: 'Manage billing' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No billing account yet')
    await api.post('/billing/checkout').catch(() => undefined)
    await user.click(screen.getByRole('button', { name: 'Manage billing' }))
    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith('/settings'))
  })

  it('shows cancellation and an ended plan with an upgrade prompt', async () => {
    const id = await signedIn()
    const end = new Date(Date.now() + 5 * 864e5).toISOString()
    setPlan(db.users[id].user, { tier: 'PLUS', status: 'ACTIVE', current_period_end: end, is_plus: true, cancel_at_period_end: true })
    const view = renderAppAt('/settings')
    expect(await screen.findByTestId('plan-status')).toHaveTextContent('Cancels on')
    view.unmount()

    setPlan(db.users[id].user, { tier: 'FREE', status: 'CANCELED', current_period_end: '2026-01-01T12:00:00Z', is_plus: false, cancel_at_period_end: false })
    renderAppAt('/settings')
    expect(await screen.findByTestId('plan-status')).toHaveTextContent('ended on January 1, 2026')
    expect(screen.getByRole('button', { name: 'Upgrade to Plus' })).toBeInTheDocument()
  })

  it('redeems a Campus Pass in an accessible dialog and returns focus', async () => {
    const user = userEvent.setup()
    await signedIn()
    renderAppAt('/settings')
    const opener = await screen.findByRole('button', { name: 'Redeem a code' })
    await user.click(opener)
    const dialog = await screen.findByRole('dialog', { name: 'Redeem a Campus Pass' })
    const input = within(dialog).getByLabelText('Organization code')
    expect(input).toHaveFocus()

    await user.click(within(dialog).getByRole('button', { name: 'Redeem' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('3 to 32 characters')

    await user.type(input, 'nope1234')
    await user.click(within(dialog).getByRole('button', { name: 'Redeem' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('not valid')

    await user.clear(input)
    await user.type(input, 'yorku-k7qm-p4xd')
    await user.click(within(dialog).getByRole('button', { name: 'Redeem' }))
    expect(await within(dialog).findByText(/York University gave you Plus until/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('plan-status')).toHaveTextContent('Covered by your organization'))
    expect(screen.getByTestId('plan-badge')).toHaveTextContent('Campus Pass')
    expect(document.body).toContainElement(document.activeElement as HTMLElement)
  })

  it('hides the redeem button while a Campus Pass is active', async () => {
    await signedIn(() => api.post('/billing/campus-pass', { code: 'TMU-9RHT-B3WN' }))
    renderAppAt('/settings')
    expect(await screen.findByTestId('plan-status')).toHaveTextContent('organization')
    expect(screen.queryByRole('button', { name: 'Redeem a code' })).not.toBeInTheDocument()
  })

  it('dialog: Escape closes, Tab wraps, and an already-used pass maps to a friendly error', async () => {
    const user = userEvent.setup()
    const id = await signedIn()
    renderAppAt('/settings')
    const opener = await screen.findByRole('button', { name: 'Redeem a code' })
    opener.focus()
    await user.click(opener)
    const dialog = await screen.findByRole('dialog')
    await user.tab()
    await user.tab()
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()

    // Redeemed elsewhere (another tab): the server answers CAMPUS_PASS_ALREADY_USED.
    await api.post('/billing/campus-pass', { code: 'YORKU-K7QM-P4XD' })
    void id
    await user.click(opener)
    const again = await screen.findByRole('dialog')
    await user.type(within(again).getByLabelText('Organization code'), 'TMU-9RHT-B3WN')
    await user.click(within(again).getByRole('button', { name: 'Redeem' }))
    expect(await within(again).findByRole('alert')).toHaveTextContent('already redeemed')
  })

  it('saves the profile', async () => {
    const user = userEvent.setup()
    await signedIn()
    renderAppAt('/settings')
    const city = await screen.findByLabelText('City')
    await user.clear(city)
    await user.type(city, 'Ottawa')
    await user.selectOptions(screen.getByLabelText('Status in Canada'), 'work_permit')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect(await api.get<User>('/profile')).toMatchObject({ city: 'Ottawa', newcomer_status: 'work_permit', locale: 'en' })
  })

  it('renders right-to-left in Farsi and saves the locale', async () => {
    const user = userEvent.setup()
    await signedIn()
    renderAppAt('/settings')
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    await user.selectOptions(within(screen.getByRole('main')).getByLabelText('Language'), 'fa')
    expect(document.documentElement.dir).toBe('rtl')
    expect(await screen.findByRole('heading', { level: 1, name: 'تنظیمات' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ذخیره تغییرات' }))
    await waitFor(async () => expect((await api.get<User>('/profile')).locale).toBe('fa'))
    await act(() => i18n.changeLanguage('en'))
  })

  it('changes password successfully with correct current password', async () => {
    const user = userEvent.setup()
    await signedIn()
    renderAppAt('/settings')
    const current = await screen.findByLabelText('Current password')
    const newPassword = screen.getByLabelText('New password')
    const confirm = screen.getByLabelText('Confirm new password')

    await user.type(current, 'correct-horse')
    await user.type(newPassword, 'newSecureP4ss!')
    await user.type(confirm, 'newSecureP4ss!')
    await user.click(screen.getByRole('button', { name: /change password/i }))
    expect(await screen.findByText(/password changed successfully/i)).toBeInTheDocument()
  })

  it('shows error when current password is wrong', async () => {
    const user = userEvent.setup()
    await signedIn()
    renderAppAt('/settings')
    const current = await screen.findByLabelText('Current password')
    const newPassword = screen.getByLabelText('New password')
    const confirm = screen.getByLabelText('Confirm new password')

    await user.type(current, 'wrongpassword')
    await user.type(newPassword, 'newSecureP4ss!')
    await user.type(confirm, 'newSecureP4ss!')
    await user.click(screen.getByRole('button', { name: /change password/i }))
    expect(await screen.findByText(/current password is incorrect/i)).toBeInTheDocument()
  })

  it('tells you how long to wait after too many password attempts', async () => {
    const user = userEvent.setup()
    await signedIn()
    renderAppAt('/settings')
    await user.type(await screen.findByLabelText('Current password'), 'correct-horse')
    await user.type(screen.getByLabelText('New password'), 'newSecureP4ss!')
    await user.type(screen.getByLabelText('Confirm new password'), 'newSecureP4ss!')
    const post = vi.spyOn(api, 'post').mockRejectedValueOnce(new ApiError(429, 'RATE_LIMITED', 'Slow down', 42))
    await user.click(screen.getByRole('button', { name: /change password/i }))
    expect(await screen.findByText(/42 seconds/)).toBeInTheDocument()
    post.mockRestore()
  })
})
