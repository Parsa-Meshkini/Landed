import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChecklistResponse, CreditOverview, LessonListResponse, TokenResponse } from '@/types/models'

type ApiModule = typeof import('@/lib/api-client')

async function loadClient(mocks: boolean): Promise<ApiModule> {
  vi.resetModules()
  vi.stubEnv('VITE_USE_MOCKS', mocks ? 'true' : 'false')
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api/v1')
  return import('@/lib/api-client')
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('mock backend (VITE_USE_MOCKS=true)', () => {
  it('registers, rejects a duplicate email, and logs in with the right password only', async () => {
    const { api, ApiError, setAccessToken } = await loadClient(true)
    const input = { email: 'Aisha@York.ca', password: 'correct-horse', name: 'Aisha' }

    const created = await api.post<TokenResponse>('/auth/register', input, { auth: false })
    expect(created.user.email).toBe('aisha@york.ca')
    expect(created.user.tier).toBe('FREE')
    expect(created.user.plan.is_plus).toBe(false)
    expect(created.token_type).toBe('bearer')
    expect(created.expires_in).toBeGreaterThan(0)
    expect(created.user.onboarding_done).toBe(false)

    await expect(api.post('/auth/register', input, { auth: false })).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_TAKEN',
    })

    setAccessToken(null)
    await expect(
      api.post('/auth/login', { email: 'aisha@york.ca', password: 'wrong' }, { auth: false }),
    ).rejects.toBeInstanceOf(ApiError)

    const session = await api.post<TokenResponse>(
      '/auth/login',
      { email: 'aisha@york.ca', password: 'correct-horse' },
      { auth: false },
    )
    expect(session.user.id).toBe(created.user.id)
  })

  it('grants Campus Pass for a valid code at signup', async () => {
    const { api } = await loadClient(true)
    const { user } = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'a@b.ca', password: 'correct-horse', name: 'A', campus_code: 'yorku-k7qm-p4xd' },
      { auth: false },
    )
    expect(user.tier).toBe('CAMPUS_PASS')
    expect(user.plan).toMatchObject({ tier: 'CAMPUS_PASS', is_plus: true })
  })

  it('signs the seeded admin demo user in with role ADMIN and rejects a bad password', async () => {
    const { api } = await loadClient(true)
    const { user } = await api.post<TokenResponse>(
      '/auth/login',
      { email: 'admin@landed.local', password: 'admin-demo-password' },
      { auth: false },
    )
    expect(user.role).toBe('ADMIN')
    await expect(
      api.post('/auth/login', { email: 'admin@landed.local', password: 'nope' }, { auth: false }),
    ).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' })
  })

  it('signs out with a 204 and ends the refresh session', async () => {
    const { api, setAccessToken } = await loadClient(true)
    const created = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'a@b.ca', password: 'correct-horse', name: 'A' },
      { auth: false },
    )
    setAccessToken(created.access_token)
    await expect(api.post('/auth/logout')).resolves.toBeUndefined()
    await expect(api.post('/auth/refresh', undefined, { auth: false })).rejects.toMatchObject({ status: 401 })
  })

  it('serves contract-shaped checklist, lesson and credit data with real content keys', async () => {
    const { api, setAccessToken } = await loadClient(true)
    const created = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'a@b.ca', password: 'correct-horse', name: 'A' },
      { auth: false },
    )
    setAccessToken(created.access_token)
    const checklist = await api.get<ChecklistResponse>('/checklist')
    expect(checklist.total).toBe(checklist.milestones.reduce((n, m) => n + m.items.length, 0))
    expect(checklist.milestones.flatMap((m) => m.items).map((i) => i.title_key)).toContain(
      'checklist.apply-for-sin.title',
    )
    const lessons = await api.get<LessonListResponse>('/lessons')
    expect(lessons.modules).toHaveLength(4)
    expect(lessons.modules[0].lessons[0].title_key).toBe('lesson.credit-scores-101.title')
  })

  it('returns 401 without a token, and restores a session through /auth/refresh', async () => {
    const { api, setAccessToken } = await loadClient(true)
    const created = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'a@b.ca', password: 'correct-horse', name: 'A' },
      { auth: false },
    )

    setAccessToken(null) // simulates a page reload: memory is gone, the "cookie" remains
    await expect(api.get('/auth/me')).rejects.toMatchObject({ status: 401 })

    const refreshed = await api.post<TokenResponse>('/auth/refresh', undefined, { auth: false })
    expect(refreshed.user.id).toBe(created.user.id)
    setAccessToken(refreshed.access_token)
    await expect(api.get('/auth/me')).resolves.toMatchObject({ id: created.user.id })
  })

  it('patches the profile and keeps it across calls', async () => {
    const { api } = await loadClient(true)
    const created = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'a@b.ca', password: 'correct-horse', name: 'A' },
      { auth: false },
    )
    const { setAccessToken } = await import('@/lib/api-client')
    setAccessToken(created.access_token)

    await api.patch('/profile', { newcomer_status: 'international_student', city: 'Toronto', onboarding_done: true })
    await expect(api.get('/profile')).resolves.toMatchObject({
      newcomer_status: 'international_student',
      city: 'Toronto',
      onboarding_done: true,
    })
  })

  it('toggles a checklist item and recomputes progress', async () => {
    const { api, setAccessToken } = await loadClient(true)
    const created = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'a@b.ca', password: 'correct-horse', name: 'A' },
      { auth: false },
    )
    setAccessToken(created.access_token)

    const before = await api.get<ChecklistResponse>('/checklist')
    expect(before.milestones.map((m) => m.milestone)).toEqual([
      'PRE_ARRIVAL',
      'WEEK_1',
      'TERM_START',
      'APARTMENT_HUNT',
      'FIRST_TAX',
    ])
    expect(before.overall_percent).toBe(0)

    const first = before.milestones[0].items[0]
    await api.patch(`/checklist/${first.id}`, { completed: true })
    const after = await api.get<ChecklistResponse>('/checklist')
    expect(after.milestones[0].completed).toBe(1)
    expect(after.overall_percent).toBeGreaterThan(0)

    await api.patch(`/checklist/${first.id}`, { completed: false })
    expect((await api.get<ChecklistResponse>('/checklist')).overall_percent).toBe(0)
  })

  it('shows the credit preview on Free and live data on Campus Pass', async () => {
    const { api, setAccessToken } = await loadClient(true)
    const free = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'free@b.ca', password: 'correct-horse', name: 'F' },
      { auth: false },
    )
    setAccessToken(free.access_token)
    expect((await api.get<CreditOverview>('/credit/overview')).preview).toBe(true)

    const pass = await api.post<TokenResponse>(
      '/auth/register',
      { email: 'pass@b.ca', password: 'correct-horse', name: 'P', campus_code: 'TMU-9RHT-B3WN' },
      { auth: false },
    )
    setAccessToken(pass.access_token)
    const live = await api.get<CreditOverview>('/credit/overview')
    expect(live).toMatchObject({ preview: false, is_plus: true, on_time_streak_months: 0, score_range: null })
  })

  it('answers unknown routes with a 404 ApiError', async () => {
    const { api } = await loadClient(true)
    await expect(api.get('/nope')).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })
})

describe('real client (VITE_USE_MOCKS=false)', () => {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  it('defaults to the same-origin /api/v1 base URL', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_USE_MOCKS', 'false')
    vi.stubEnv('VITE_API_BASE_URL', undefined as unknown as string)
    const { api } = await import('@/lib/api-client')
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    await api.get('/health', { auth: false })
    expect(new URL(fetchMock.mock.calls[0][0] as string).pathname).toBe('/api/v1/health')
  })

  it('sends the bearer token, credentials and a JSON body', async () => {
    const { api, setAccessToken } = await loadClient(false)
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    setAccessToken('abc')

    await api.post('/profile', { city: 'Toronto' }, { query: { dry: true } })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://api.test/api/v1/profile?dry=true')
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    expect(init.body).toBe('{"city":"Toronto"}')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc')
  })

  it('refreshes once on 401 and retries the original request with the new token', async () => {
    const { api, setAccessToken, getAccessToken } = await loadClient(false)
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(401, { detail: { code: 'TOKEN_EXPIRED', message: 'expired' } }))
      .mockResolvedValueOnce(json(200, { access_token: 'fresh' }))
      .mockResolvedValueOnce(json(200, { id: 'u1' }))
    vi.stubGlobal('fetch', fetchMock)
    setAccessToken('stale')

    await expect(api.get('/auth/me')).resolves.toEqual({ id: 'u1' })

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][0]).toContain('/auth/refresh')
    const retryHeaders = (fetchMock.mock.calls[2][1] as RequestInit).headers as Record<string, string>
    expect(retryHeaders.Authorization).toBe('Bearer fresh')
    expect(getAccessToken()).toBe('fresh')
  })

  it('sends a wrong password once, without refreshing or ending the session', async () => {
    const { api, setAccessToken, getAccessToken, setSessionExpiredHandler } = await loadClient(false)
    const expired = vi.fn()
    setSessionExpiredHandler(expired)
    setAccessToken('good')
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json(401, { detail: { code: 'INVALID_CREDENTIALS', message: 'Wrong password' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      api.post('/auth/change-password', { current_password: 'typo', new_password: 'correct-horse' }),
    ).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(getAccessToken()).toBe('good')
    expect(expired).not.toHaveBeenCalled()
  })

  it('shares one refresh between parallel 401s', async () => {
    const { api, setAccessToken } = await loadClient(false)
    let refreshes = 0
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url.includes('/auth/refresh')) {
        refreshes++
        return json(200, { access_token: 'fresh' })
      }
      const auth = (init.headers as Record<string, string>).Authorization
      return auth === 'Bearer fresh' ? json(200, { ok: true }) : json(401, { detail: { code: 'X', message: 'x' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    setAccessToken('stale')

    await Promise.all([api.get('/checklist'), api.get('/lessons'), api.get('/credit/overview')])
    expect(refreshes).toBe(1)
  })

  it('shares one refresh between session restore and parallel callers (issue #29)', async () => {
    const { refreshTokens, getAccessToken } = await loadClient(false)
    let refreshes = 0
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        refreshes++
        await gate // keep the first request in flight while the others ask
        return json(200, { access_token: 'fresh', token_type: 'bearer', expires_in: 900, user: { id: 'u1' } })
      }),
    )

    const calls = [refreshTokens(), refreshTokens(), refreshTokens()] // e.g. StrictMode's double effect
    release()
    const results = await Promise.all(calls)

    expect(refreshes).toBe(1)
    expect(results.every((r) => r === results[0] && r?.access_token === 'fresh')).toBe(true)
    expect(getAccessToken()).toBe('fresh')
    await refreshTokens() // once settled, the next refresh is a new request (the cookie rotated)
    expect(refreshes).toBe(2)
  })

  it('takes the cross-tab Web Lock around each refresh when the browser has one', async () => {
    const { refreshTokens } = await loadClient(false)
    const held: string[] = []
    vi.stubGlobal('navigator', {
      ...navigator,
      locks: { request: vi.fn(async (name: string, task: () => Promise<unknown>) => (held.push(name), task())) },
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(200, { access_token: 'fresh' })))

    await expect(refreshTokens()).resolves.toMatchObject({ access_token: 'fresh' })
    expect(held).toEqual(['landed:auth-refresh'])
  })

  it('resolves null, without throwing, when there is no session or the network fails', async () => {
    const { refreshTokens, getAccessToken, setAccessToken } = await loadClient(false)
    setAccessToken(null)
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(json(401, { detail: { code: 'INVALID_REFRESH_TOKEN', message: 'expired' } }))
        .mockRejectedValueOnce(new TypeError('Failed to fetch')),
    )
    await expect(refreshTokens()).resolves.toBeNull()
    await expect(refreshTokens()).resolves.toBeNull()
    expect(getAccessToken()).toBeNull()
  })

  it('clears the session and notifies the app when refresh fails', async () => {
    const { api, setAccessToken, getAccessToken, setSessionExpiredHandler } = await loadClient(false)
    const expired = vi.fn()
    setSessionExpiredHandler(expired)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json(401, { detail: { code: 'NO_SESSION', message: 'Session expired.' } })),
    )
    setAccessToken('stale')

    await expect(api.get('/checklist')).rejects.toMatchObject({ status: 401, code: 'NO_SESSION' })
    expect(expired).toHaveBeenCalledTimes(1)
    expect(getAccessToken()).toBeNull()
  })

  it('keeps Retry-After on a 429 so the form can say how long to wait', async () => {
    const { api } = await loadClient(false)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail: { code: 'RATE_LIMITED', message: 'Too many requests. Try again in 17 seconds.' },
          }),
          { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '17' } },
        ),
      ),
    )
    await expect(api.post('/auth/login', { email: 'a', password: 'b' }, { auth: false })).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      retryAfter: 17,
    })
  })

  it('never retries or refreshes public endpoints', async () => {
    const { api } = await loadClient(false)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json(401, { detail: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.post('/auth/login', { email: 'a', password: 'b' }, { auth: false })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect.',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('maps non-JSON failures to a generic ApiError and 204 to undefined', async () => {
    const { api } = await loadClient(false)
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }))
        .mockResolvedValueOnce(new Response(null, { status: 204 })),
    )

    await expect(api.get('/health', { auth: false })).rejects.toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' })
    await expect(api.post('/auth/logout')).resolves.toBeUndefined()
  })
})

it('discards an in-flight restore on sign-out and allows an explicit login after an outage', async () => {
  const { api, getAccessToken, logoutPending, refreshTokens, signOut } = await loadClient(false)
  let finishRefresh!: (response: Response) => void
  const response = new Promise<Response>((resolve) => { finishRefresh = resolve })
  const fetchMock = vi.fn()
    .mockReturnValueOnce(response)
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(Response.json({ access_token: 'new-session' }))
  vi.stubGlobal('fetch', fetchMock)

  const restore = refreshTokens()
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
  const logout = signOut()
  finishRefresh(Response.json({ access_token: 'old-session' }))
  await expect(restore).resolves.toBeNull()
  await logout
  expect(getAccessToken()).toBeNull()
  expect(logoutPending()).toBe(true)
  await expect(refreshTokens()).resolves.toBeNull()
  expect(fetchMock).toHaveBeenCalledTimes(2)

  await api.post('/auth/login', {}, { auth: false })
  expect(logoutPending()).toBe(false)
})

it('sends logout when storage reads work but writes fail, and survives reload', async () => {
  const { signOut, logoutPending, LOGOUT_PENDING } = await loadClient(false)
  document.cookie = LOGOUT_PENDING + '=; Path=/; Max-Age=0'
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'))
  vi.stubGlobal('fetch', fetchMock)
  try {
    await signOut()
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(logoutPending()).toBe(true)
    const reloaded = await loadClient(false)
    expect(reloaded.logoutPending()).toBe(true)
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await reloaded.retryLogout()
    expect(reloaded.logoutPending()).toBe(false)
    expect(document.cookie).not.toContain(LOGOUT_PENDING)
  } finally {
    write.mockRestore()
    document.cookie = LOGOUT_PENDING + '=; Path=/; Max-Age=0'
  }
})
