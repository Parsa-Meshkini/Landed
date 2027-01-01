import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { db } from '@/lib/mock'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

const saveJson = vi.hoisted(() => vi.fn())
vi.mock('@/lib/save-file', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/save-file')>()),
  saveJson,
}))

afterEach(() => vi.restoreAllMocks())

beforeEach(async () => {
  saveJson.mockClear()
  await resetWorld()
})

describe('/settings/privacy', () => {
  it('loads consents with their defaults and explains each one', async () => {
    await registerAisha(true)
    renderAppAt('/settings/privacy')
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy Center' })).toBeInTheDocument()
    const analytics = await screen.findByRole('switch', { name: 'Product analytics' })
    expect(analytics).toHaveAttribute('aria-checked', 'false')
    // Not pre-ticked, and not switchable until Landed sends email (#64).
    const email = screen.getByRole('switch', { name: 'Email reminders' })
    expect(email).toHaveAttribute('aria-checked', 'false')
    expect(email).toBeDisabled()
    expect(email).toHaveAccessibleDescription(/Coming soon/)
    expect(analytics).toHaveAccessibleDescription(/count how features are used/)
  })

  it('saves a toggle immediately and announces Saved', async () => {
    const user = userEvent.setup()
    await registerAisha(true)
    renderAppAt('/settings/privacy')
    const partner = await screen.findByRole('switch', { name: 'Partner offers' })
    await user.click(partner)
    expect(partner).toHaveAttribute('aria-checked', 'true') // optimistic
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect((await api.get<{ partner_offers_opt_in: boolean }>('/privacy/consents')).partner_offers_opt_in).toBe(true)
  })

  it('rolls a toggle back when saving fails', async () => {
    const user = userEvent.setup()
    await registerAisha(true)
    renderAppAt('/settings/privacy')
    const analytics = await screen.findByRole('switch', { name: 'Product analytics' })
    const patch = vi.spyOn(api, 'patch').mockRejectedValueOnce(new ApiError(500, 'X', 'fail'))
    await user.click(analytics)
    expect(await screen.findByText(/Could not save/)).toBeInTheDocument()
    expect(analytics).toHaveAttribute('aria-checked', 'false')
    patch.mockRestore()
  })

  it('shows an error with Retry when consents cannot load', async () => {
    await registerAisha(true)
    const get = vi.spyOn(api, 'get').mockRejectedValue(new ApiError(500, 'X', 'fail'))
    renderAppAt('/settings/privacy')
    expect(await screen.findByText(/could not load your privacy settings/, undefined, { timeout: 4000 })).toBeInTheDocument()
    get.mockRestore()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('switch', { name: 'Product analytics' })).toBeInTheDocument()
  })

  it('exports data as landed-data-export-<date>.json', async () => {
    const user = userEvent.setup()
    await registerAisha(true)
    renderAppAt('/settings/privacy')
    await user.click(await screen.findByRole('button', { name: 'Export my data' }))
    await waitFor(() => expect(saveJson).toHaveBeenCalled())
    const [filename, data] = saveJson.mock.calls[0] as [string, { profile: { email: string }; consents: unknown }]
    expect(filename).toMatch(/^landed-data-export-\d{4}-\d{2}-\d{2}\.json$/)
    expect(data.profile.email).toBe('aisha@york.ca')
    expect(data.consents).toBeTruthy()
    expect(await screen.findByText(/^Saved landed-data-export/)).toBeInTheDocument()
  })

  it('states the zero-SIN rule and the simulated bureau reporting', async () => {
    await registerAisha(true)
    renderAppAt('/settings/privacy')
    expect(await screen.findByText('We never collect your SIN')).toBeInTheDocument()
    expect(screen.getByText(/simulated until a credit-reporting partner/)).toBeInTheDocument()
  })

  it('needs the email or DELETE before deleting, then removes the account and goes to /login', async () => {
    const user = userEvent.setup()
    const { user: me } = await registerAisha(true)
    renderAppAt('/settings/privacy')
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete your account?' })
    const confirm = screen.getByRole('button', { name: 'Delete forever' })
    expect(confirm).toBeDisabled()
    const input = screen.getByRole('textbox')
    expect(input).toHaveFocus()
    await user.type(input, 'delet')
    expect(confirm).toBeDisabled()
    await user.type(input, 'e')
    expect(confirm).toBeDisabled() // case-sensitive word
    await user.clear(input)
    await user.type(input, 'aisha@york.ca')
    expect(dialog).toBeInTheDocument()
    expect(confirm).toBeEnabled()
    await user.click(confirm)
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    expect(db.users[me.id]).toBeUndefined()
    expect(db.session.userId).toBeNull()
    expect(await screen.findByTestId('account-deleted-banner')).toHaveTextContent(
      'Your account has been deleted.',
    )
  })

  it.each([
    ['confirmed', /subscription is cancelled/],
    ['pending', /couldn't confirm yet.*keep trying/],
  ])('says so when the paid subscription is %s (#109)', async (subscription_cancellation, notice) => {
    const user = userEvent.setup()
    await registerAisha(true)
    renderAppAt('/settings/privacy')
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }))
    await user.type(await screen.findByRole('textbox'), 'DELETE')
    const del = vi.spyOn(api, 'delete').mockResolvedValueOnce({ subscription_cancellation })
    await user.click(screen.getByRole('button', { name: 'Delete forever' }))
    expect(await screen.findByTestId('account-deleted-banner')).toHaveTextContent(notice)
    del.mockRestore()
  })

  it('cancels with Escape and surfaces API errors', async () => {
    const user = userEvent.setup()
    await registerAisha(true)
    renderAppAt('/settings/privacy')
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }))
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete my account' }))
    const del = vi.spyOn(api, 'delete').mockRejectedValueOnce(new ApiError(500, 'X', 'Server exploded'))
    await user.type(screen.getByRole('textbox'), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Delete forever' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Server exploded')
    expect(window.location.pathname).toBe('/settings/privacy')
    del.mockRestore()
  })

  it('renders right-to-left in Farsi', async () => {
    await registerAisha(true)
    await act(() => i18n.changeLanguage('fa'))
    renderAppAt('/settings/privacy')
    expect(await screen.findByRole('heading', { level: 1, name: 'مرکز حریم خصوصی' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
})
