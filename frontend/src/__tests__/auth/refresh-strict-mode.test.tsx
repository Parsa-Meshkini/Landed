import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Real client (no mocks): count the /auth/refresh requests the browser would send.
vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCKS', 'false')
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api/v1')
})

afterEach(() => vi.unstubAllGlobals())

describe('session restore on page load (issue #29, #68)', () => {
  it('sends a single refresh under StrictMode, whose effects run twice', async () => {
    const { markSessionPresent } = await import('@/lib/api-client')
    markSessionPresent()

    const refreshCalls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        refreshCalls.push(url)
        await new Promise((r) => setTimeout(r, 20)) // still in flight when the 2nd effect runs
        return new Response(
          JSON.stringify({
            access_token: 'fresh',
            token_type: 'bearer',
            expires_in: 900,
            user: { id: 'u1', email: 'aisha@york.ca', name: 'Aisha', onboarding_done: true },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }),
    )
    const { AuthProvider } = await import('@/components/auth/AuthProvider')
    const { useAuth } = await import('@/hooks/useAuth')
    function Probe() {
      const { status, user } = useAuth()
      return <p data-testid="status">{`${status}:${user?.email ?? ''}`}</p>
    }

    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <AuthProvider>
            <Probe />
          </AuthProvider>
        </QueryClientProvider>
      </StrictMode>,
    )

    expect(await screen.findByText('authenticated:aisha@york.ca')).toBeInTheDocument()
    expect(refreshCalls).toHaveLength(1)
    expect(refreshCalls[0]).toBe('http://api.test/api/v1/auth/refresh')
  })

  it('skips /auth/refresh when there is no session hint (issue #68)', async () => {
    const { clearSessionHint } = await import('@/lib/api-client')
    clearSessionHint()

    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const { AuthProvider } = await import('@/components/auth/AuthProvider')
    const { useAuth } = await import('@/hooks/useAuth')
    function Probe() {
      const { status } = useAuth()
      return <p data-testid="status">{status}</p>
    }

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'))
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
