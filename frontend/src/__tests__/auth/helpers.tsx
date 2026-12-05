import { act, render } from '@testing-library/react'
import App from '@/App'
import type { TokenResponse } from '@/types/models'
import { api, setAccessToken } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { resetMockDb } from '@/lib/mock'

export async function resetWorld() {
  localStorage.clear()
  resetMockDb()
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
  if (onboardingDone) await api.patch('/profile', { onboarding_done: true })
  return res
}
