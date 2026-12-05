import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, setAccessToken, setSessionExpiredHandler } from '@/lib/api-client'
import { AuthContext, type AuthContextValue, type AuthStatus } from '@/lib/auth-context'
import type {
  AppUser,
  LoginRequest,
  ProfileResponse,
  ProfileUpdate,
  RegisterRequest,
  Role,
  TokenResponse,
  UserPublic,
} from '@/types/models'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<AppUser | null>(null)
  const roleRef = useRef<Role>('USER')

  /** The access token is already set; load the full profile and pair it with the role. */
  const loadUser = useCallback(async (role: Role) => {
    const profile = await api.get<ProfileResponse>('/profile')
    roleRef.current = role
    const next: AppUser = { ...profile, role }
    setUser(next)
    setStatus('authenticated')
    return next
  }, [])

  const startSession = useCallback(
    async (response: TokenResponse) => {
      setAccessToken(response.access_token)
      return loadUser(response.user.role)
    },
    [loadUser],
  )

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
        const refreshed = await api.post<TokenResponse>('/auth/refresh', undefined, { auth: false })
        setAccessToken(refreshed.access_token)
        const me = await api.get<UserPublic>('/auth/me')
        const profile = await api.get<ProfileResponse>('/profile')
        if (!cancelled) {
          roleRef.current = me.role
          setUser({ ...profile, role: me.role })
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
    const updated = await api.patch<ProfileResponse>('/profile', changes)
    const next: AppUser = { ...updated, role: roleRef.current }
    setUser(next)
    return next
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, updateProfile }),
    [status, user, login, register, logout, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
