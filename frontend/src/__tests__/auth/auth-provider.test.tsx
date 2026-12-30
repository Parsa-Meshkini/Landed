import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/components/auth/AuthProvider'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { useAuth } from '@/hooks/useAuth'
import { setAccessToken, setSessionExpiredHandler } from '@/lib/api-client'
import { registerAisha, resetWorld } from './helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>()
  return { ...actual, setSessionExpiredHandler: vi.fn(actual.setSessionExpiredHandler) }
})

beforeEach(resetWorld)

function Probe() {
  const { status, user, logout } = useAuth()
  return (
    <div>
      <p data-testid="status">{status}</p>
      <p data-testid="who">{user?.email ?? 'nobody'}</p>
      <button onClick={() => void logout()}>logout</button>
    </div>
  )
}

const tree = (initial = '/', client = new QueryClient()) => (
  <QueryClientProvider client={client}>
    <AuthProvider>
      <MemoryRouter initialEntries={[initial]}>
        <Routes>
          <Route path="/" element={<Probe />} />
          <Route path="/login" element={<p>login page</p>} />
          <Route path="/onboarding" element={<p>onboarding page</p>} />
          <Route element={<ProtectedRoute allowIncomplete />}>
            <Route path="/open" element={<p>allow-incomplete content</p>} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/secret" element={<p>secret content</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  </QueryClientProvider>
)

async function seedSession(done: boolean) {
  await registerAisha(done)
  setAccessToken(null) // reload: memory gone, mock "cookie" stays
}

describe('AuthProvider', () => {
  it('is loading, then anonymous when there is no session', async () => {
    localStorage.setItem('landed.has-session', '1') // a returning visitor whose session ended (#68)
    render(tree())
    expect(screen.getByTestId('status')).toHaveTextContent('loading')
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'))
  })

  it('restores the session through refresh', async () => {
    await seedSession(true)
    render(tree())
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('aisha@york.ca'))
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated')
  })

  it('logs out', async () => {
    await seedSession(true)
    render(tree())
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    await userEvent.click(screen.getByRole('button', { name: 'logout' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'))
    expect(screen.getByTestId('who')).toHaveTextContent('nobody')
  })

  it('ends the session when the session-expired handler fires', async () => {
    await seedSession(true)
    render(tree())
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    const handler = vi.mocked(setSessionExpiredHandler).mock.calls.map((c) => c[0]).findLast(Boolean)
    expect(handler).toBeTypeOf('function')
    act(() => handler?.())
    expect(screen.getByTestId('status')).toHaveTextContent('anonymous')
  })

  // Review fix: User B must never see User A's cached data on a shared browser.
  it('clears every cached query on logout', async () => {
    await seedSession(true)
    const client = new QueryClient()
    render(tree('/', client))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    client.setQueryData(['checklist'], { overall_percent: 42 })
    client.setQueryData(['budget', '2026-12'], { net_cents: 1234 })
    expect(client.getQueryCache().getAll()).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'logout' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'))

    expect(client.getQueryData(['checklist'])).toBeUndefined()
    expect(client.getQueryData(['budget', '2026-12'])).toBeUndefined()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
  })

  it('clears every cached query when the session expires', async () => {
    await seedSession(true)
    const client = new QueryClient()
    render(tree('/', client))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    client.setQueryData(['credit', 'overview'], { is_plus: true })
    const handler = vi.mocked(setSessionExpiredHandler).mock.calls.map((c) => c[0]).findLast(Boolean)

    act(() => handler?.())

    expect(screen.getByTestId('status')).toHaveTextContent('anonymous')
    expect(client.getQueryData(['credit', 'overview'])).toBeUndefined()
  })
})

describe('ProtectedRoute', () => {
  it('renders a busy placeholder while loading', () => {
    localStorage.setItem('landed.has-session', '1')
    render(tree('/secret'))
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
  })

  it('sends anonymous visitors to /login', async () => {
    render(tree('/secret'))
    expect(await screen.findByText('login page')).toBeInTheDocument()
  })

  it('sends users who have not finished onboarding to /onboarding', async () => {
    await seedSession(false)
    render(tree('/secret'))
    expect(await screen.findByText('onboarding page')).toBeInTheDocument()
  })

  it('lets allowIncomplete routes through before onboarding is done', async () => {
    await seedSession(false)
    render(tree('/open'))
    expect(await screen.findByText('allow-incomplete content')).toBeInTheDocument()
  })

  it('lets finished users in', async () => {
    await seedSession(true)
    render(tree('/secret'))
    expect(await screen.findByText('secret content')).toBeInTheDocument()
  })
})

it('stays signed out after a failed logout and retries when connectivity returns', async () => {
  const { api, logoutPending } = await import('@/lib/api-client')
  window.history.replaceState({}, '', '/dashboard')
  await seedSession(true)
  const first = render(tree())
  await screen.findByText('authenticated')
  const post = vi.spyOn(api, 'post').mockRejectedValue(new TypeError('offline'))
  try {
    await userEvent.click(screen.getByRole('button', { name: 'logout' }))
    await screen.findByText('anonymous')
    first.unmount()
    const second = render(tree())
    await screen.findByText('anonymous')
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
    post.mockRestore()
    window.dispatchEvent(new Event('online'))
    await waitFor(() => expect(logoutPending()).toBe(false))
    second.unmount()
    render(tree())
    await screen.findByText('anonymous')
  } finally {
    window.history.replaceState({}, '', '/')
    post.mockRestore()
  }
})

it('clears the local fallback when another tab finishes sign-out', async () => {
  const { api, LOGOUT_PENDING, logoutPending } = await import('@/lib/api-client')
  await seedSession(true)
  render(tree())
  await screen.findByText('authenticated')
  const post = vi.spyOn(api, 'post').mockRejectedValue(new TypeError('offline'))
  try {
    await userEvent.click(screen.getByRole('button', { name: 'logout' }))
    await screen.findByText('anonymous')
    expect(logoutPending()).toBe(true)
    localStorage.removeItem(LOGOUT_PENDING)
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: LOGOUT_PENDING, newValue: null })))
    expect(logoutPending()).toBe(false)
    expect(document.cookie).not.toContain(LOGOUT_PENDING)
  } finally {
    post.mockRestore()
  }
})
