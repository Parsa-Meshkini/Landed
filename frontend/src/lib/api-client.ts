import type { ApiErrorBody, TokenResponse } from '@/types/models'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1'
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter: number | null

  constructor(status: number, code: string, message: string, retryAfter: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export interface RequestOptions {
  method?: HttpMethod
  body?: unknown
  query?: Record<string, string | number | boolean | undefined>
  /** Set false for public endpoints (login, register, report verify): no Bearer, no refresh retry. */
  auth?: boolean
  signal?: AbortSignal
}

/* Access token lives in memory only. The refresh token is an HTTP-only cookie the browser manages. */
let accessToken: string | null = null
let onSessionExpired: (() => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken() {
  return accessToken
}

/*
 * Session hint (#68): a flag, not a secret, saying this browser signed in and has not signed out.
 * Without it, a public page skips the silent refresh, which could only fail with a 401.
 */
const SESSION_HINT_KEY = 'landed.has-session'

export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1'
  } catch {
    return true // storage blocked: fall back to always trying, as before
  }
}

export function setSessionHint(on: boolean) {
  try {
    if (on) localStorage.setItem(SESSION_HINT_KEY, '1')
    else localStorage.removeItem(SESSION_HINT_KEY)
  } catch {
    // Private browsing: the hint is only an optimisation.
  }
}

/** AuthContext registers this so a failed refresh sends the user back to /login. */
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = new URL(`${API_BASE_URL}${path}`, window.location.origin)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value))
  }
  return url.toString()
}

async function send(path: string, options: RequestOptions) {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`

  return fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: 'include',
    signal: options.signal,
  })
}

function retryAfterSeconds(response: Response): number | null {
  const raw = response.headers.get('Retry-After')
  if (!raw) return null
  const seconds = Number(raw)
  if (!Number.isFinite(seconds) || seconds < 0) return null
  return Math.ceil(seconds)
}

async function toApiError(response: Response) {
  const retryAfter = retryAfterSeconds(response)
  try {
    const body = (await response.json()) as Partial<ApiErrorBody>
    if (body.detail?.code) {
      return new ApiError(response.status, body.detail.code, body.detail.message, retryAfter)
    }
  } catch {
    // Non-JSON error body: fall through to the generic error.
  }
  return new ApiError(response.status, 'UNKNOWN_ERROR', response.statusText || 'Request failed', retryAfter)
}

/*
 * Every refresh rotates the HttpOnly cookie and revokes the old one, so two refreshes must never
 * race each other with the same cookie (issue #29):
 * - in this tab, all callers (session restore on load, which React StrictMode runs twice in dev,
 *   and parallel 401 retries) share one in-flight request;
 * - across tabs, the Web Locks API makes refreshes take turns, so the next tab sends the cookie
 *   the previous one just received. Without Web Locks, the API's short reuse grace still covers it.
 */
const REFRESH_LOCK = 'landed:auth-refresh'
let refreshing: Promise<TokenResponse | null> | null = null

/** The last refresh got no answer from the API, so it says nothing about the session itself. */
let unreachable = false
export const refreshUnreachable = () => unreachable

async function postRefresh(): Promise<TokenResponse | null> {
  unreachable = false
  try {
    if (USE_MOCKS) {
      const { mockRequest } = await import('./mock')
      return await mockRequest<TokenResponse>('/auth/refresh', { method: 'POST', auth: false })
    }
    const response = await send('/auth/refresh', { method: 'POST', auth: false })
    unreachable = response.status >= 502 && response.status <= 504
    return response.ok ? ((await response.json()) as TokenResponse) : null
  } catch {
    unreachable = true
    return null // network error or no session: the caller treats both as "not signed in"
  }
}

async function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks?.request) return task() // older browsers and jsdom
  return await locks.request(REFRESH_LOCK, task)
}

// Persist only the sign-out intent. The server owns the HttpOnly cookie.
export const LOGOUT_PENDING = 'landed.logout-pending'
let pendingInMemory = false
let logoutAttempt: Promise<void> | null = null

export function logoutPending(): boolean {
  let stored = false
  try {
    stored = localStorage.getItem(LOGOUT_PENDING) === '1'
  } catch {
    // The in-memory and cookie flags also cover blocked storage.
  }
  return stored || pendingInMemory || document.cookie.split('; ').includes(`${LOGOUT_PENDING}=1`)
}

export function clearLogoutPending() {
  setLogoutPending(false)
}

function setLogoutPending(pending: boolean) {
  pendingInMemory = pending
  try {
    if (pending) localStorage.setItem(LOGOUT_PENDING, '1')
    else localStorage.removeItem(LOGOUT_PENDING)
  } catch {
    // Keep a first-party cookie even when storage is readable but cannot be written.
  }
  document.cookie = `${LOGOUT_PENDING}=1; Path=/; SameSite=Strict; Max-Age=${pending ? 31536000 : 0}`
}

export function retryLogout(): Promise<void> {
  if (!logoutPending()) return Promise.resolve()
  logoutAttempt ??= withSessionLock(async () => {
    // Without Web Locks, wait for this tab's cookie rotation to settle first.
    if (!navigator.locks) await refreshing
    // A different tab may have finished while we waited for the lock.
    if (!logoutPending()) return
    await api.post('/auth/logout', undefined, { auth: false, signal: AbortSignal.timeout(10000) })
    setLogoutPending(false)
  }).catch(() => {
    // Keep restoration disabled until the next online event or page load.
  }).finally(() => {
    logoutAttempt = null
  })
  return logoutAttempt
}

export function signOut(): Promise<void> {
  setLogoutPending(true)
  return retryLogout()
}

/** Exchange the refresh cookie for a new access token. Resolves `null` when there is no valid session. */
export function refreshTokens(): Promise<TokenResponse | null> {
  if (logoutPending()) return Promise.resolve(null)
  refreshing ??= withSessionLock(async () => {
    if (logoutPending()) return null
    const tokens = await postRefresh()
    if (logoutPending()) return null
    if (tokens) {
      accessToken = tokens.access_token
      setSessionHint(true)
    }
    return tokens
  }).finally(() => {
    refreshing = null
  })
  return refreshing
}

async function refreshSession(): Promise<boolean> {
  return (await refreshTokens()) !== null
}

/**
 * A 401 for a mistyped password (change password or email) is an answer, not an expired session.
 * Retrying it would send the wrong password twice and use up the rate limit twice as fast.
 */
async function isWrongPassword(response: Response): Promise<boolean> {
  return (await toApiError(response.clone())).code === 'INVALID_CREDENTIALS'
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (path === '/auth/login' || path === '/auth/register') {
    // A delayed logout response must never clear a new login cookie.
    await logoutAttempt
    return withSessionLock(async () => {
      const result = await perform<T>(path, options)
      setLogoutPending(false)
      setSessionHint(true)
      return result
    })
  }
  const result = await perform<T>(path, options)
  if (path === '/auth/logout') setSessionHint(false)
  return result
}

async function perform<T>(path: string, options: RequestOptions): Promise<T> {
  if (USE_MOCKS) {
    const { mockRequest } = await import('./mock')
    return mockRequest<T>(path, options)
  }

  let response = await send(path, options)

  if (
    response.status === 401 &&
    options.auth !== false &&
    path !== '/auth/refresh' &&
    !(await isWrongPassword(response))
  ) {
    if (await refreshSession()) {
      response = await send(path, options)
    } else if (!unreachable) {
      accessToken = null
      onSessionExpired?.()
    }
  }

  if (!response.ok) throw await toApiError(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

type BodylessOptions = Omit<RequestOptions, 'method' | 'body'>
type BodyOptions = Omit<RequestOptions, 'method' | 'body'>

export const api = {
  get: <T>(path: string, options?: BodylessOptions) => request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: BodyOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: BodyOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: BodylessOptions) => request<T>(path, { ...options, method: 'DELETE' }),
}
