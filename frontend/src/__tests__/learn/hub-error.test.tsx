import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, setAccessToken } from '@/lib/api-client'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)
afterEach(() => vi.restoreAllMocks())

async function signedIn(prepare?: () => Promise<unknown>) {
  await registerAisha(true)
  await prepare?.()
  setAccessToken(null) // reload: the provider restores the session via the mock cookie
}

describe('Learn hub error', () => {
  it('shows an error state with Retry', async () => {
    await signedIn()
    const real = api.get
    const spy = vi
      .spyOn(api, 'get')
      .mockImplementation((path, ...rest) =>
        path === '/lessons' ? Promise.reject(new Error('boom')) : real(path, ...rest),
      )
    const user = userEvent.setup()
    renderAppAt('/learn')
    const alert = await screen.findByRole('alert', undefined, { timeout: 4000 })
    expect(alert).toHaveTextContent('We could not load the lessons')
    spy.mockRestore()
    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('0 of 8 lessons complete')).toBeInTheDocument()
  })
})
