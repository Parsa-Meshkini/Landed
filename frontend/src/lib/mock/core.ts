/** Auth, profile and /auth/me. Owned by the foundation task; faithful to the contract. */
import { setAccessToken } from '../api-client'
import type { LoginRequest, ProfileUpdate, RegisterRequest, TokenResponse } from '@/types/models'
import {
  campusPlan,
  currentRecord,
  currentUser,
  db,
  fail,
  freePlan,
  newId,
  saveDb,
  toUserPublic,
  tokenFor,
  type MockRoute,
  type MockUserRecord,
} from './db'

const CAMPUS_CODES = new Set(['YORK2026', 'TMU2026', 'SENECA2026'])
const EXPIRES_IN_SECONDS = 900

function isCampusCode(code: string | null | undefined) {
  return Boolean(code && CAMPUS_CODES.has(code.trim().toUpperCase()))
}

function newReferralCode(name: string) {
  const stem = name.replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase().padEnd(4, 'X')
  return `${stem}${Math.floor(1000 + Math.random() * 9000)}`
}

function signIn(record: MockUserRecord): TokenResponse {
  db.session.userId = record.profile.id
  saveDb()
  return {
    access_token: tokenFor(record.profile.id),
    token_type: 'bearer',
    expires_in: EXPIRES_IN_SECONDS,
    user: toUserPublic(record),
  }
}

export const routes: MockRoute[] = [
  [
    'POST',
    /^\/auth\/register$/,
    ({ body }) => {
      const input = body as RegisterRequest
      const email = input.email.trim().toLowerCase()
      if (Object.values(db.users).some((r) => r.profile.email === email)) {
        fail(409, 'EMAIL_TAKEN', 'An account with this email already exists.')
      }
      const id = newId()
      const record: MockUserRecord = {
        role: 'USER',
        password: input.password,
        created_at: new Date().toISOString(),
        profile: {
          id,
          email,
          name: input.name.trim(),
          locale: input.locale ?? 'en',
          newcomer_status: null,
          arrival_stage: null,
          city: null,
          onboarding_done: false,
          referral_code: newReferralCode(input.name),
          plan: isCampusCode(input.campus_code) ? campusPlan() : freePlan(),
        },
      }
      db.users[id] = record
      return signIn(record)
    },
  ],
  [
    'POST',
    /^\/auth\/login$/,
    ({ body }) => {
      const input = body as LoginRequest
      const email = input.email.trim().toLowerCase()
      const record = Object.values(db.users).find((r) => r.profile.email === email)
      if (!record || record.password !== input.password) {
        fail(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
      }
      return signIn(record)
    },
  ],
  [
    'POST',
    /^\/auth\/refresh$/,
    () => {
      const record = db.session.userId ? db.users[db.session.userId] : undefined
      if (!record) fail(401, 'NO_SESSION', 'Session expired.')
      return signIn(record)
    },
  ],
  [
    'POST',
    /^\/auth\/logout$/,
    () => {
      db.session.userId = null
      saveDb()
      setAccessToken(null)
      return undefined
    },
  ],
  ['GET', /^\/auth\/me$/, () => toUserPublic(currentRecord())],
  ['GET', /^\/profile$/, () => currentUser()],
  [
    'PATCH',
    /^\/profile$/,
    ({ body }) => {
      const profile = currentUser()
      const { campus_code, ...fields } = body as ProfileUpdate
      for (const [key, value] of Object.entries(fields)) {
        if (value !== null && value !== undefined) Object.assign(profile, { [key]: value })
      }
      if (isCampusCode(campus_code)) profile.plan = campusPlan()
      saveDb()
      return profile
    },
  ],
]
