import { createContext } from 'react'
import type { AppUser, LoginRequest, ProfileUpdate, RegisterRequest } from '@/types/models'

/** `loading` while the first session restore is in flight; never render protected UI in that state. */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  user: AppUser | null
  login: (input: LoginRequest) => Promise<AppUser>
  register: (input: RegisterRequest) => Promise<AppUser>
  logout: () => Promise<void>
  /** PATCH /profile, then keep the in-memory user in sync with the returned profile. */
  updateProfile: (changes: ProfileUpdate) => Promise<AppUser>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
