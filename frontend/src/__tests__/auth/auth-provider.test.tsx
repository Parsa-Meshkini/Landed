import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/components/auth/AuthProvider'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { useAuth } from '@/hooks/useAuth'
import * as apiClient from '@/lib/api-client'
import { markSessionPresent, setAccessToken, setSessionExpiredHandler } from '@/lib/api-client'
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
  it('is anonymous immediately when there is no session hint', async () => {
    render(tree())
    // No hint → skip /auth/refresh; effect finishes inside render's act() (issue #68).
    expect(screen.getByTestId('status')).toHaveTextContent('anonymous')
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
    markSessionPresent()
    // Hold restore open so ProtectedRoute stays on the loading placeholder.
    const spy = vi.spyOn(apiClient, 'refreshTokens').mockReturnValue(new Promise(() => {}))
    try {
      render(tree('/secret'))
      expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    } finally {
      spy.mockRestore()
    }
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
