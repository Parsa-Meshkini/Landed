import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, setAccessToken } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { ApiError } from '@/lib/api-client'
import type { TokenResponse } from '@/types/models'
import { SLOW, SLOW_TEST, holdGet, registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)
afterEach(() => vi.restoreAllMocks())

async function loginAdmin() {
  const res = await api.post<TokenResponse>(
    '/auth/login',
    { email: 'admin@landed.local', password: 'admin-demo-password' },
    { auth: false },
  )
  setAccessToken(res.access_token)
}

describe('/admin', () => {
  it('shows a loading state first', async () => {
    await loginAdmin()
    const hold = holdGet('/admin/kpis')
    renderAppAt('/admin')
    expect(await screen.findByText('Loading KPIs', {}, SLOW)).toBeInTheDocument()
    hold.release()
    await screen.findAllByRole('meter', {}, SLOW)
  }, SLOW_TEST)

  it('shows the four Year-1 KPIs as meters with values and targets', async () => {
    await loginAdmin()
    renderAppAt('/admin')
    expect(await screen.findByRole('heading', { level: 1, name: 'Admin KPIs' })).toBeInTheDocument()
    const meters = await screen.findAllByRole('meter')
    expect(meters).toHaveLength(4)
    const signups = screen.getByRole('meter', { name: 'Total sign-ups' })
    expect(signups).toHaveAttribute('aria-valuemax', '5000')
    expect(signups.getAttribute('aria-valuetext')).toMatch(/of 5,000/)
    expect(screen.getByRole('meter', { name: 'Active partners' })).toHaveAttribute('aria-valuemax', '5')
    expect(screen.getByText('Target 10%')).toBeInTheDocument()
    expect(screen.getByText('Target 40%')).toBeInTheDocument()
  })

  it('lists campus pass redemptions, the referral funnel and partner clicks', async () => {
    await loginAdmin()
    renderAppAt('/admin')
    const campus = await screen.findByRole('table', { name: 'Campus Pass redemptions' })
    expect(within(campus).getByText('YORKU-K7QM-P4XD')).toBeInTheDocument()
    expect(within(campus).getByText('Seneca Polytechnic')).toBeInTheDocument()
    expect(within(campus).getAllByText('Active').length).toBeGreaterThan(0)
    expect(within(campus).getByText('YORK2026')).toBeInTheDocument()
    expect(within(campus).getByText('Retired')).toBeInTheDocument()
    expect(screen.getByText(/Schools with a live Campus Pass/)).toBeInTheDocument()
    expect(screen.getByText('No referrals yet.')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Partner clicks' })).toBeInTheDocument()
  })

  it('refreshes the snapshot', async () => {
    const user = userEvent.setup()
    await loginAdmin()
    renderAppAt('/admin')
    await screen.findAllByRole('meter')
    expect(screen.getByText(/^Generated /)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Refresh' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled())
  })

  it('redirects non-admins to the dashboard', async () => {
    await registerAisha(true)
    renderAppAt('/admin')
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
    expect(screen.queryByRole('meter')).not.toBeInTheDocument()
  })

  it('mock API refuses non-admins with 403', async () => {
    await registerAisha(true)
    await expect(api.get('/admin/kpis')).rejects.toMatchObject({ status: 403 })
    await expect(api.get('/admin/kpis')).rejects.toBeInstanceOf(ApiError)
  })

  it('shows access denied on a 403 and an error with Retry on other failures', async () => {
    await loginAdmin()
    const get = vi.spyOn(api, 'get').mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'no'))
    const view = renderAppAt('/admin')
    expect(await screen.findByText('Access denied')).toBeInTheDocument()
    view.unmount()
    get.mockRestore()

    const failing = vi.spyOn(api, 'get').mockRejectedValue(new ApiError(500, 'BOOM', 'x'))
    renderAppAt('/admin')
    expect(await screen.findByText(/could not load the KPIs/, undefined, { timeout: 4000 })).toBeInTheDocument()
    failing.mockRestore()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findAllByRole('meter')).toHaveLength(4)
  })

  it('renders right-to-left in Farsi', async () => {
    await loginAdmin()
    await act(() => i18n.changeLanguage('fa'))
    renderAppAt('/admin')
    expect(await screen.findByRole('heading', { level: 1, name: 'شاخص‌های مدیریتی' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
})
