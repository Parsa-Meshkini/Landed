import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, markSessionPresent, setAccessToken } from '@/lib/api-client'
import type { TokenResponse } from '@/types/models'
import { registerAisha, renderAppAt, resetWorld } from './auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)

async function signedIn() {
  await registerAisha(true)
  setAccessToken(null) // reload: the provider restores the session through the mock cookie
}

describe('app route table', () => {
  it.each([
    ['/checklist', 'Checklist'],
    ['/learn', 'Learn'],
    ['/learn/credit-scores-101', 'Canadian Credit Scores 101'],
    ['/credit', 'Credit'],
    ['/reports', 'Reports'],
    ['/budget', 'Budget'],
    ['/partners', 'Partners'],
    ['/referrals', 'Referrals'],
    ['/settings', 'Settings'],
    ['/settings/privacy', 'Privacy Center'],
  ])('renders %s inside the app shell for a signed-in user', async (path, heading) => {
    await signedIn()
    renderAppAt(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('redirects non-admins from /admin to the dashboard', async () => {
    await signedIn()
    renderAppAt('/admin')
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
  })

  it('lets the admin demo user open /admin', async () => {
    const res = await api.post<TokenResponse>(
      '/auth/login',
      { email: 'admin@landed.local', password: 'admin-demo-password' },
      { auth: false },
    )
    expect(res.user.role).toBe('ADMIN')
    markSessionPresent()
    setAccessToken(null)
    renderAppAt('/admin')
    expect(await screen.findByRole('heading', { level: 1, name: 'Admin KPIs' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/admin')
  })
})
