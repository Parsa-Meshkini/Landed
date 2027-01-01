import { useQueryClient } from '@tanstack/react-query'
import { startTransition, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  api, clearLogoutPending, hasSessionHint, LOGOUT_PENDING, refreshTokens, retryLogout, setAccessToken,
  setSessionExpiredHandler, setSessionHint, signOut,
} from '@/lib/api-client'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { clearOfflineCopy, openOfflineCopy, restoreOfflineUser } from '@/lib/offline'
import { AuthContext, type AuthContextValue, type AuthStatus } from '@/lib/auth-context'
import type { AppUser, LoginRequest, ProfileUpdate, RegisterRequest, TokenResponse } from '@/types/models'

/** Pages anyone can open. Without a session hint they skip the restore attempt (#68). */
const PUBLIC_PATH =
  /^\/(?:pricing|login|signup|forgot-password|reset-password|confirm-email|verify\/[^/]+)?\/?$/

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  // A visitor who never signed in on this browser has no refresh cookie, so on a public page there
  // is nothing to restore and the request could only fail with a 401 (#68). App pages still try
  // without the hint, so sessions started before the hint existed keep working.
  const [skipRestore] = useState(() => !hasSessionHint() && PUBLIC_PATH.test(window.location.pathname))
  const [status, setStatus] = useState<AuthStatus>(skipRestore ? 'anonymous' : 'loading')
  const [user, setUser] = useState<AppUser | null>(null)

  /** Login, register and refresh all return a TokenResponse whose `user` is the full User. */
  const startSession = useCallback((response: TokenResponse) => {
    setAccessToken(response.access_token)
    setSessionHint(true)
    openOfflineCopy(response.user)
    setUser(response.user)
    setStatus('authenticated')
    return response.user
  }, [])

  const endSession = useCallback(() => {
    setAccessToken(null)
    setSessionHint(false)
    clearOfflineCopy()
    setUser(null)
    setStatus('anonymous')
    // Drop every cached query so the next person to sign in on this browser can never see
    // the previous user's checklist, budget, credit or reports, even briefly.
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    const retry = () => void retryLogout()
    function onStorage(event: StorageEvent) {
      if (event.key !== LOGOUT_PENDING) return
      if (event.newValue === '1') endSession()
      else clearLogoutPending()
    }
    retry()
    window.addEventListener('online', retry)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('online', retry)
      window.removeEventListener('storage', onStorage)
    }
  }, [endSession])

  // Restore the session on first load: the refresh cookie survives reloads, the access token does not.
  // refreshTokens() is single-flight, so StrictMode's second effect run joins the same request
  // instead of racing it with the same (about to be rotated) cookie (issue #29).
  useEffect(() => {
    if (skipRestore) return
    let cancelled = false
    void refreshTokens().then((refreshed) => {
      if (cancelled) return
      if (refreshed) return startSession(refreshed)
      // No connection: carry on with the saved lessons and checklist (#71).
      const saved = restoreOfflineUser()
      if (!saved) return endSession()
      setUser(saved)
      setStatus('authenticated')
    })
    return () => {
      cancelled = true
    }
  }, [skipRestore, startSession, endSession])

  // A failed silent refresh mid-session sends the user back to /login via ProtectedRoute.
  useEffect(() => {
    setSessionExpiredHandler(endSession)
    return () => setSessionExpiredHandler(null)
  }, [endSession])

  useOfflineSync(status === 'authenticated', startSession, endSession)

  const login = useCallback(
    async (input: LoginRequest) => startSession(await api.post<TokenResponse>('/auth/login', input, { auth: false })),
    [startSession],
  )

  const register = useCallback(
    async (input: RegisterRequest) =>
      startSession(await api.post<TokenResponse>('/auth/register', input, { auth: false })),
    [startSession],
  )

  const logout = useCallback(async () => {
    // Keep local sign-out in the same transition as any pending router navigation.
    startTransition(endSession)
    await signOut()
  }, [endSession])

  const updateProfile = useCallback(async (changes: ProfileUpdate) => {
    const updated = await api.patch<AppUser>('/profile', changes)
    openOfflineCopy(updated)
    setUser(updated)
    return updated
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, updateProfile }),
    [status, user, login, register, logout, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
