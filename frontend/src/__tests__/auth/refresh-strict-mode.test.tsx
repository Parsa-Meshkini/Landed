import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Real client (no mocks): count the /auth/refresh requests the browser would send.
vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCKS', 'false')
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api/v1')
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  window.history.pushState({}, '', '/')
})

function stubFetch(calls: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      calls.push(url)
      return new Response(JSON.stringify({ detail: { code: 'INVALID_REFRESH_TOKEN', message: 'no' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }),
  )
}

async function mountProvider() {
  const { AuthProvider } = await import('@/components/auth/AuthProvider')
  const { useAuth } = await import('@/hooks/useAuth')
  function Probe() {
    return <p data-testid="status">{useAuth().status}</p>
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('session hint (#68)', () => {
  it.each([
    '/',
    '/pricing',
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
    '/confirm-email',
    '/verify/abc123',
  ])(
    'skips the refresh on %s for a visitor who never signed in here',
    async (path) => {
      window.history.pushState({}, '', path)
      const calls: string[] = []
      stubFetch(calls)
      await mountProvider()
      expect(await screen.findByText('anonymous')).toBeInTheDocument()
      expect(calls).toEqual([])
    },
  )

  it('still tries on an app page, so a session from before the hint existed survives', async () => {
    window.history.pushState({}, '', '/dashboard')
    const calls: string[] = []
    stubFetch(calls)
    await mountProvider()
    expect(await screen.findByText('anonymous')).toBeInTheDocument()
    expect(calls).toEqual(['http://api.test/api/v1/auth/refresh'])
  })

  it('tries on a public page once this browser has signed in, and forgets after a failed restore', async () => {
    localStorage.setItem('landed.has-session', '1')
    const calls: string[] = []
    stubFetch(calls)
    await mountProvider()
    expect(await screen.findByText('anonymous')).toBeInTheDocument()
    expect(calls).toHaveLength(1)
    expect(localStorage.getItem('landed.has-session')).toBeNull()
  })
})

describe('session restore on page load (issue #29)', () => {
  it('sends a single refresh under StrictMode, whose effects run twice', async () => {
    localStorage.setItem('landed.has-session', '1') // a returning visitor (#68)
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
})
