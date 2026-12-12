import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  api,
  clearSessionHint,
  hasSessionHint,
  markSessionPresent,
  refreshTokens,
  setAccessToken,
  setSessionExpiredHandler,
} from '@/lib/api-client'
import { AuthContext, type AuthContextValue, type AuthStatus } from '@/lib/auth-context'
import type { AppUser, LoginRequest, ProfileUpdate, RegisterRequest, TokenResponse } from '@/types/models'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<AppUser | null>(null)

  /** Login, register and refresh all return a TokenResponse whose `user` is the full User. */
  const startSession = useCallback((response: TokenResponse) => {
    markSessionPresent()
    setAccessToken(response.access_token)
    setUser(response.user)
    setStatus('authenticated')
    return response.user
  }, [])

  const endSession = useCallback(() => {
    clearSessionHint()
    setAccessToken(null)
    setUser(null)
    setStatus('anonymous')
    // Drop every cached query so the next person to sign in on this browser can never see
    // the previous user's checklist, budget, credit or reports, even briefly.
    queryClient.clear()
  }, [queryClient])

  // Restore the session on first load: the refresh cookie survives reloads, the access token does not.
  // Skip the silent refresh when there is no session hint so anonymous page views do not 401 (issue #68).
  // refreshTokens() is single-flight, so StrictMode's second effect run joins the same request
  // instead of racing it with the same (about to be rotated) cookie (issue #29).
  useEffect(() => {
    let cancelled = false
    if (!hasSessionHint()) {
      endSession()
      return
    }
    void refreshTokens().then((refreshed) => {
      if (cancelled) return
      if (refreshed) startSession(refreshed)
      else endSession()
    })
    return () => {
      cancelled = true
    }
  }, [startSession, endSession])

  // A failed silent refresh mid-session sends the user back to /login via ProtectedRoute.
  useEffect(() => {
    setSessionExpiredHandler(endSession)
    return () => setSessionExpiredHandler(null)
  }, [endSession])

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
    try {
      await api.post('/auth/logout')
    } finally {
      endSession()
    }
  }, [endSession])

  const updateProfile = useCallback(async (changes: ProfileUpdate) => {
    const updated = await api.patch<AppUser>('/profile', changes)
    setUser(updated)
    return updated
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, updateProfile }),
    [status, user, login, register, logout, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
