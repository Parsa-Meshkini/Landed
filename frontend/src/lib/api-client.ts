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

/** Non-secret hint that a refresh cookie may exist (issue #68). JS cannot read the HttpOnly refresh cookie. */
const SESSION_HINT_COOKIE = 'landed_has_session'

export function markSessionPresent() {
  document.cookie = `${SESSION_HINT_COOKIE}=1; Path=/; SameSite=Lax`
}

export function clearSessionHint() {
  document.cookie = `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
}

export function hasSessionHint(): boolean {
  return document.cookie.split(';').some((part) => part.trim().startsWith(`${SESSION_HINT_COOKIE}=`))
}

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken() {
  return accessToken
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

async function postRefresh(): Promise<TokenResponse | null> {
  try {
    if (USE_MOCKS) {
      const { mockRequest } = await import('./mock')
      return await mockRequest<TokenResponse>('/auth/refresh', { method: 'POST', auth: false })
    }
    const response = await send('/auth/refresh', { method: 'POST', auth: false })
    return response.ok ? ((await response.json()) as TokenResponse) : null
  } catch {
    return null // network error or no session: the caller treats both as "not signed in"
  }
}

async function withRefreshLock(task: () => Promise<TokenResponse | null>): Promise<TokenResponse | null> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks?.request) return task() // older browsers and jsdom
  return await locks.request(REFRESH_LOCK, task)
}

/** Exchange the refresh cookie for a new access token. Resolves `null` when there is no valid session. */
export function refreshTokens(): Promise<TokenResponse | null> {
  refreshing ??= withRefreshLock(postRefresh)
    .then((tokens) => {
      if (tokens) accessToken = tokens.access_token
      return tokens
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function refreshSession(): Promise<boolean> {
  return (await refreshTokens()) !== null
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (USE_MOCKS) {
    const { mockRequest } = await import('./mock')
    return mockRequest<T>(path, options)
  }

  let response = await send(path, options)

  if (response.status === 401 && options.auth !== false && path !== '/auth/refresh') {
    if (await refreshSession()) {
      response = await send(path, options)
    } else {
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
