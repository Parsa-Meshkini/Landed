import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setAccessToken, setSessionExpiredHandler } from '@/lib/api-client'
import { AuthContext, type AuthContextValue, type AuthStatus } from '@/lib/auth-context'
import type { AuthResponse, LoginRequest, ProfileUpdate, RegisterRequest, User } from '@/types/models'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<User | null>(null)

  const startSession = useCallback((response: AuthResponse) => {
    setAccessToken(response.access_token)
    setUser(response.user)
    setStatus('authenticated')
    return response.user
  }, [])

  const endSession = useCallback(() => {
    setAccessToken(null)
    setUser(null)
    setStatus('anonymous')
  }, [])

  // Restore the session on first load: the refresh cookie survives reloads, the access token does not.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const refreshed = await api.post<{ access_token: string }>('/auth/refresh', undefined, { auth: false })
        setAccessToken(refreshed.access_token)
        const me = await api.get<User>('/auth/me')
        if (!cancelled) {
          setUser(me)
          setStatus('authenticated')
        }
      } catch {
        if (!cancelled) endSession()
      }
    })()
    return () => {
      cancelled = true
    }
  }, [endSession])

  // A failed silent refresh mid-session sends the user back to /login via ProtectedRoute.
  useEffect(() => {
    setSessionExpiredHandler(endSession)
    return () => setSessionExpiredHandler(null)
  }, [endSession])

  const login = useCallback(
    async (input: LoginRequest) => startSession(await api.post<AuthResponse>('/auth/login', input, { auth: false })),
    [startSession],
  )

  const register = useCallback(
    async (input: RegisterRequest) =>
      startSession(await api.post<AuthResponse>('/auth/register', input, { auth: false })),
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
    const updated = await api.patch<User>('/profile', changes)
    setUser(updated)
    return updated
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, updateProfile }),
    [status, user, login, register, logout, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
