import { createContext } from 'react'
import type { LoginRequest, ProfileUpdate, RegisterRequest, User } from '@/types/models'

/** `loading` while the first session restore is in flight; never render protected UI in that state. */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  login: (input: LoginRequest) => Promise<User>
  register: (input: RegisterRequest) => Promise<User>
  logout: () => Promise<void>
  /** PATCH /profile and keep the in-memory user in sync. */
  updateProfile: (changes: ProfileUpdate) => Promise<User>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
