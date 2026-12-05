/**
 * Shared state and helpers for the mock backend. Feature modules import from here (not from
 * `./index`) so there is no import cycle with the route registry.
 */
import { ApiError, getAccessToken } from '../api-client'
import type { PlanSummary, ProfileResponse, Role, UserPublic } from '@/types/models'

const STORAGE_KEY = 'landed.mock.db'
export const TOKEN_PREFIX = 'mock-token-'

export interface MockUserRecord {
  profile: ProfileResponse
  role: Role
  password: string
  created_at: string
}

export interface Db {
  users: Record<string, MockUserRecord>
  session: { userId: string | null }
  /**
   * Per-feature state, keyed by feature name (`checklist`, `credit`, ...). Each feature module
   * owns its own key; read it with `featureState()` so the shape is created on first use.
   */
  feature: Record<string, unknown>
}

export interface MockRequestContext {
  /** Regex capture groups from the route pattern. */
  params: string[]
  body: unknown
  query: Record<string, string | number | boolean | undefined>
}

export type MockHandler = (ctx: MockRequestContext) => unknown
/** `[method, pathPattern, handler]`. The path has no `/api/v1` prefix and no query string. */
export type MockRoute = [method: string, pattern: RegExp, handler: MockHandler]

export const ADMIN_ID = '00000000-0000-4000-8000-0000000000ad'

export function freePlan(): PlanSummary {
  return { tier: 'FREE', status: 'ACTIVE', current_period_end: null, is_plus: false }
}

export function campusPlan(): PlanSummary {
  return { tier: 'CAMPUS_PASS', status: 'ACTIVE', current_period_end: null, is_plus: true }
}

function seedAdmin(): MockUserRecord {
  return {
    role: 'ADMIN',
    password: 'admin-demo-password',
    created_at: '2026-01-01T00:00:00Z',
    profile: {
      id: ADMIN_ID,
      email: 'admin@landed.local',
      name: 'Landed Admin',
      locale: 'en',
      newcomer_status: null,
      arrival_stage: null,
      city: 'Toronto',
      onboarding_done: true,
      referral_code: 'ADMIN001',
      plan: { tier: 'PLUS', status: 'ACTIVE', current_period_end: null, is_plus: true },
    },
  }
}

function emptyDb(): Db {
  return { users: { [ADMIN_ID]: seedAdmin() }, session: { userId: null }, feature: {} }
}

function loadDb(): Db {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...emptyDb(), ...(JSON.parse(raw) as Db) }
  } catch {
    // Storage unavailable or corrupt: start fresh.
  }
  return emptyDb()
}

/** One stable object: `resetMockDb` mutates it in place, so importers never hold a stale copy. */
export const db: Db = loadDb()

export function saveDb() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Keep working in memory.
  }
}

/** Test and dev helper: wipe all mock data (the admin demo user is re-seeded). */
export function resetMockDb() {
  Object.assign(db, emptyDb())
  saveDb()
}

/** A feature module's private state bag, created with `init()` on first use. */
export function featureState<T>(key: string, init: () => T): T {
  return (db.feature[key] ??= init()) as T
}

export function fail(status: number, code: string, message: string): never {
  throw new ApiError(status, code, message)
}

export function newId() {
  return crypto.randomUUID()
}

export function tokenFor(userId: string) {
  return `${TOKEN_PREFIX}${userId}`
}

export function currentRecord(): MockUserRecord {
  const token = getAccessToken()
  const userId = token?.startsWith(TOKEN_PREFIX) ? token.slice(TOKEN_PREFIX.length) : null
  const record = userId ? db.users[userId] : undefined
  if (!record) fail(401, 'UNAUTHENTICATED', 'Not signed in.')
  return record
}

/** The signed-in user's profile (401 when there is no valid token). */
export function currentUser(): ProfileResponse {
  return currentRecord().profile
}

export function requireAdmin(): MockUserRecord {
  const record = currentRecord()
  if (record.role !== 'ADMIN') fail(403, 'FORBIDDEN', 'Admin access required.')
  return record
}

export function toUserPublic(record: MockUserRecord): UserPublic {
  const { profile, role } = record
  return {
    id: profile.id,
    email: profile.email,
    name: profile.name,
    role,
    locale: profile.locale,
    onboarding_done: profile.onboarding_done,
    referral_code: profile.referral_code,
    plan: profile.plan,
  }
}
