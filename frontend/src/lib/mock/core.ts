/** Auth, profile and /auth/me. Owned by the foundation task; faithful to the contract. */
import { isWeakPassword } from '@/components/auth/validation'
import { setAccessToken } from '../api-client'
import type { LoginRequest, ProfileUpdate, RegisterRequest, TokenResponse, User } from '@/types/models'
import {
  campusPlan,
  currentUser,
  db,
  fail,
  freePlan,
  setPlan,
  newId,
  saveDb,
  tokenFor,
  type MockRoute,
  type MockUserRecord,
} from './db'

const CAMPUS_CODES = new Set(['YORKU-K7QM-P4XD', 'TMU-9RHT-B3WN', 'SENECA-5JZC-V8EK'])
const EXPIRES_IN_SECONDS = 900

function isCampusCode(code: string | null | undefined) {
  return Boolean(code && CAMPUS_CODES.has(code.trim().toUpperCase()))
}

function newReferralCode(name: string) {
  const stem = name.replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase().padEnd(4, 'X')
  return `${stem}${Math.floor(1000 + Math.random() * 9000)}`
}

function signIn(record: MockUserRecord): TokenResponse {
  db.session.userId = record.user.id
  saveDb()
  return {
    access_token: tokenFor(record.user.id),
    token_type: 'bearer',
    expires_in: EXPIRES_IN_SECONDS,
    user: record.user,
  }
}

export const routes: MockRoute[] = [
  [
    'POST',
    /^\/auth\/register$/,
    ({ body }) => {
      const input = body as RegisterRequest
      const email = input.email.trim().toLowerCase()
      if (isWeakPassword(input.password, { email, name: input.name }))
        fail(422, 'WEAK_PASSWORD', 'This password is too common or easy to guess')
      if (Object.values(db.users).some((r) => r.user.email === email)) {
        fail(409, 'EMAIL_TAKEN', 'An account with this email already exists.')
      }
      const id = newId()
      const user: User = {
        id,
        email,
        name: input.name.trim(),
        role: 'USER',
        locale: input.locale ?? 'en',
        newcomer_status: null,
        arrival_stage: null,
        city: null,
        onboarding_done: false,
        referral_code: newReferralCode(input.name),
        tier: 'FREE',
        plan: freePlan(),
        created_at: new Date().toISOString(),
      }
      if (isCampusCode(input.campus_code)) setPlan(user, campusPlan())
      const record: MockUserRecord = { user, password: input.password }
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
      const record = Object.values(db.users).find((r) => r.user.email === email)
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
  [
    'POST',
    /^\/auth\/change-password$/,
    ({ body }) => {
      const input = body as { current_password: string; new_password: string }
      const record = db.session.userId ? db.users[db.session.userId] : undefined
      if (!record || record.password !== input.current_password) {
        fail(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.')
      }
      if (
        isWeakPassword(input.new_password, {
          email: record.user.email,
          name: record.user.name,
        })
      ) {
        fail(422, 'WEAK_PASSWORD', 'This password is too common or easy to guess')
      }
      record.password = input.new_password
      saveDb()
      return undefined
    },
  ],
  [
    'POST',
    /^\/auth\/change-email$/,
    ({ body }) => {
      const input = body as { current_password: string }
      const record = db.session.userId ? db.users[db.session.userId] : undefined
      if (!record || record.password !== input.current_password) {
        fail(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.')
      }
      return { accepted: true }
    },
  ],
  [
    'POST',
    /^\/auth\/email\/confirm$/,
    ({ body }) => {
      if ((body as { token: string }).token.startsWith('invalid')) {
        fail(400, 'INVALID_EMAIL_TOKEN', 'This confirmation link is invalid or has expired')
      }
      return undefined
    },
  ],
  ['POST', /^\/auth\/password\/forgot$/, () => ({ accepted: true })],
  [
    'POST',
    /^\/auth\/password\/reset$/,
    ({ body }) => {
      const input = body as { token: string; new_password: string }
      // Mock links carry no real token: anything starting with "invalid" plays an expired link.
      if (input.token.startsWith('invalid')) {
        fail(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid or has expired')
      }
      if (isWeakPassword(input.new_password)) {
        fail(422, 'WEAK_PASSWORD', 'This password is too common or easy to guess')
      }
      return undefined
    },
  ],
  ['GET', /^\/auth\/me$/, () => currentUser()],
  ['GET', /^\/profile$/, () => currentUser()],
  [
    'PATCH',
    /^\/profile$/,
    ({ body }) => {
      const user = currentUser()
      // The mock attaches a referral code silently; the referral ledger belongs to P-4.2.
      const { campus_code, referral_code: _referral, ...fields } = body as ProfileUpdate
      void _referral
      if (_referral) {
        const wanted = _referral.trim().toUpperCase()
        if (wanted === user.referral_code.toUpperCase()) fail(400, 'REFERRAL_SELF', "You can't use your own referral code")
        if (!Object.values(db.users).some((r) => r.user.referral_code.toUpperCase() === wanted)) {
          fail(404, 'REFERRAL_CODE_INVALID', "That referral code doesn't exist")
        }
      }
      if (campus_code && !isCampusCode(campus_code)) fail(404, 'CAMPUS_CODE_INVALID', "That Campus Pass code isn't valid")
      for (const [key, value] of Object.entries(fields)) {
        if (value !== null && value !== undefined) Object.assign(user, { [key]: value })
      }
      if (isCampusCode(campus_code)) setPlan(user, campusPlan())
      saveDb()
      return user
    },
  ],
]
