import { act, render } from '@testing-library/react'
import { vi } from 'vitest'
import App from '@/App'
import type { TokenResponse } from '@/types/models'
import { api, clearSessionHint, markSessionPresent, setAccessToken } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { resetMockDb } from '@/lib/mock'

export async function resetWorld() {
  localStorage.clear()
  resetMockDb()
  clearSessionHint()
  setAccessToken(null)
  await act(() => i18n.changeLanguage('en'))
}

/** Renders the real route table at `path` (BrowserRouter reads window.location). */
export function renderAppAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
}

/** Registers aisha@york.ca through the mock API and leaves the token set (signed in, in memory). */
export async function registerAisha(onboardingDone: boolean) {
  const res = await api.post<TokenResponse>(
    '/auth/register',
    { email: 'aisha@york.ca', password: 'correct-horse', name: 'Aisha' },
    { auth: false },
  )
  setAccessToken(res.access_token)
  markSessionPresent() // simulate AuthProvider.startSession so reload tests still refresh
  if (onboardingDone) await api.patch('/profile', { onboarding_done: true })
  return res
}

/** A generous wait for UI that sits behind a lazy route: a busy CI runner can take over a second to load one. */
export const SLOW = { timeout: 5000 }
/** Per-test limit for tests that wait on `SLOW` more than once (Vitest's default is 5s). */
export const SLOW_TEST = 15_000

/**
 * Holds every `api.get` to `path` open until `release()` is called, so a test can look at the
 * loading state without racing the mock's latency. Other requests (auth bootstrap, ...) pass
 * through. `respond` replaces the real answer when given. Call `restore()` or rely on
 * `vi.restoreAllMocks()`.
 */
export function holdGet(path: string | RegExp, respond?: () => Promise<unknown>) {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const matches = (p: string) => (typeof path === 'string' ? p === path : path.test(p))
  const real = api.get.bind(api) as (path: string, ...rest: unknown[]) => Promise<unknown>
  const spy = vi.spyOn(api, 'get').mockImplementation(((p: string, ...rest: unknown[]) =>
    matches(p) ? gate.then(() => (respond ? respond() : real(p, ...rest))) : real(p, ...rest)) as never)
  return { release, restore: () => spy.mockRestore() }
}
