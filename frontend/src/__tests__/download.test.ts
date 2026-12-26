import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('refreshes once and retries when the access token no longer works', async () => {
  vi.stubEnv('VITE_USE_MOCKS', 'false')
  vi.resetModules()
  const { setAccessToken } = await import('@/lib/api-client')
  const { downloadAuthenticated } = await import('@/lib/download')
  setAccessToken('old')
  const sent: (string | null)[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).endsWith('/auth/refresh')) return Response.json({ access_token: 'new' })
    const auth = new Headers(init?.headers).get('Authorization')
    sent.push(auth)
    return auth === 'Bearer new' ? new Response('pdf') : new Response(null, { status: 401 })
  }))
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()

  await downloadAuthenticated('/reports/landlord/1/pdf', 'report.pdf')
  expect(sent).toEqual(['Bearer old', 'Bearer new'])
  expect(URL.createObjectURL).toHaveBeenCalledOnce()
})
