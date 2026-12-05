/**
 * Offline backend for `VITE_USE_MOCKS=true`. Loaded lazily by api-client.ts.
 *
 * It behaves like the real API: bearer-token auth, a refresh "cookie" (a stored session id),
 * 401 / 409 errors in the documented `{ detail: { code, message } }` shape, and state that
 * survives a page reload. Covers the Stage 1 and 2 endpoints the frontend needs first;
 * add handlers here as later stages need them.
 */
import { ApiError, getAccessToken, setAccessToken, type RequestOptions } from './api-client'
import type {
  AuthResponse,
  ChecklistItem,
  ChecklistResponse,
  CreditOverview,
  LessonSummary,
  LoginRequest,
  Milestone,
  ProfileUpdate,
  RegisterRequest,
  User,
} from '@/types/models'

const STORAGE_KEY = 'landed.mock.db'
const LATENCY_MS = 120
const CAMPUS_CODES = new Set(['YORK2026', 'TMU2026', 'SENECA2026'])

interface MockDb {
  users: Record<string, { user: User; password: string }>
  sessionUserId: string | null
  checklistDone: Record<string, Record<string, string>> // userId -> itemId -> completed_at
}

function emptyDb(): MockDb {
  return { users: {}, sessionUserId: null, checklistDone: {} }
}

function loadDb(): MockDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as MockDb
  } catch {
    // Storage unavailable or corrupt: start fresh.
  }
  return emptyDb()
}

let db = loadDb()

function saveDb() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Keep working in memory.
  }
}

/** Test and dev helper: wipe all mock data. */
export function resetMockDb() {
  db = emptyDb()
  saveDb()
}

/* Seed data */

function item(
  milestone: Milestone,
  sort_order: number,
  slug: string,
  est_minutes: number,
  linked_lesson_slug: string | null = null,
): Omit<ChecklistItem, 'completed' | 'completed_at'> {
  return {
    id: `item-${slug}`,
    slug,
    milestone,
    sort_order,
    title_key: `checklist.items.${slug}.title`,
    desc_key: `checklist.items.${slug}.desc`,
    why_order_key: `checklist.items.${slug}.why`,
    est_minutes,
    linked_lesson_slug,
  }
}

const CHECKLIST_SEED = [
  item('PRE_ARRIVAL', 1, 'gather-documents', 30),
  item('PRE_ARRIVAL', 2, 'research-housing', 45),
  item('WEEK_1', 1, 'apply-sin', 20),
  item('WEEK_1', 2, 'open-chequing', 40),
  item('WEEK_1', 3, 'phone-plan', 25),
  item('TERM_START', 1, 'health-coverage', 30),
  item('TERM_START', 2, 'presto-card', 10),
  item('TERM_START', 3, 'credit-101', 3, 'credit-scores'),
  item('APARTMENT_HUNT', 1, 'tenant-rights', 5, 'renting-ontario'),
  item('APARTMENT_HUNT', 2, 'landlord-report', 10),
  item('FIRST_TAX', 1, 'cra-my-account', 20),
  item('FIRST_TAX', 2, 'file-first-return', 60, 'first-taxes'),
]

const MILESTONE_ORDER: Milestone[] = ['PRE_ARRIVAL', 'WEEK_1', 'TERM_START', 'APARTMENT_HUNT', 'FIRST_TAX']

const LESSONS_SEED: LessonSummary[] = [
  ['credit-scores', 1, 3],
  ['banking-savings', 2, 3],
  ['first-taxes', 3, 3],
  ['renting-ontario', 4, 3],
].map(([slug, module, read_minutes]) => ({
  slug: slug as string,
  module: module as number,
  sort_order: module as number,
  read_minutes: read_minutes as number,
  title_key: `lessons.${slug}.title`,
  summary_key: `lessons.${slug}.summary`,
  completed: false,
  quiz_score: null,
}))

/* Helpers */

function fail(status: number, code: string, message: string): never {
  throw new ApiError(status, code, message)
}

function tokenFor(userId: string) {
  return `mock-token-${userId}`
}

function currentUser(): User {
  const token = getAccessToken()
  const userId = token?.startsWith('mock-token-') ? token.slice('mock-token-'.length) : null
  const record = userId ? db.users[userId] : undefined
  if (!record) fail(401, 'UNAUTHENTICATED', 'Not signed in.')
  return record.user
}

function newReferralCode(name: string) {
  const stem = name.replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase().padEnd(4, 'X')
  return `${stem}${Math.floor(1000 + Math.random() * 9000)}`
}

function signIn(user: User): AuthResponse {
  db.sessionUserId = user.id
  saveDb()
  return { access_token: tokenFor(user.id), token_type: 'bearer', user }
}

function buildChecklist(userId: string): ChecklistResponse {
  const done = db.checklistDone[userId] ?? {}
  const milestones = MILESTONE_ORDER.map((milestone) => {
    const items = CHECKLIST_SEED.filter((i) => i.milestone === milestone).map((i) => ({
      ...i,
      completed: i.id in done,
      completed_at: done[i.id] ?? null,
    }))
    const completed = items.filter((i) => i.completed).length
    return {
      milestone,
      items,
      completed,
      total: items.length,
      percent: Math.round((completed / items.length) * 100),
    }
  })
  const total = CHECKLIST_SEED.length
  const completed = milestones.reduce((sum, m) => sum + m.completed, 0)
  return { milestones, overall_percent: Math.round((completed / total) * 100) }
}

/* Route table */

type Handler = (ctx: { params: string[]; body: unknown }) => unknown

const routes: Array<[method: string, pattern: RegExp, handler: Handler]> = [
  [
    'POST',
    /^\/auth\/register$/,
    ({ body }) => {
      const input = body as RegisterRequest
      const email = input.email.trim().toLowerCase()
      if (Object.values(db.users).some((r) => r.user.email === email)) {
        fail(409, 'EMAIL_TAKEN', 'An account with this email already exists.')
      }
      const id = crypto.randomUUID()
      const campus = input.campus_code?.toUpperCase()
      const user: User = {
        id,
        email,
        name: input.name.trim(),
        role: 'USER',
        locale: 'en',
        newcomer_status: null,
        arrival_stage: null,
        city: null,
        onboarding_done: false,
        referral_code: newReferralCode(input.name),
        tier: campus && CAMPUS_CODES.has(campus) ? 'CAMPUS_PASS' : 'FREE',
      }
      db.users[id] = { user, password: input.password }
      return signIn(user)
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
      return signIn(record.user)
    },
  ],
  [
    'POST',
    /^\/auth\/refresh$/,
    () => {
      const record = db.sessionUserId ? db.users[db.sessionUserId] : undefined
      if (!record) fail(401, 'NO_SESSION', 'Session expired.')
      return { access_token: tokenFor(record.user.id) }
    },
  ],
  [
    'POST',
    /^\/auth\/logout$/,
    () => {
      db.sessionUserId = null
      saveDb()
      setAccessToken(null)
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
      const { campus_code, referral_code: _ignored, ...fields } = body as ProfileUpdate
      void _ignored
      Object.assign(user, fields)
      if (campus_code && CAMPUS_CODES.has(campus_code.toUpperCase())) user.tier = 'CAMPUS_PASS'
      saveDb()
      return user
    },
  ],
  ['GET', /^\/checklist$/, () => buildChecklist(currentUser().id)],
  [
    'PATCH',
    /^\/checklist\/([^/]+)$/,
    ({ params, body }) => {
      const user = currentUser()
      const itemId = params[0]
      const target = CHECKLIST_SEED.find((i) => i.id === itemId)
      if (!target) fail(404, 'ITEM_NOT_FOUND', 'Checklist item not found.')
      const done = (db.checklistDone[user.id] ??= {})
      if ((body as { completed: boolean }).completed) done[itemId] = new Date().toISOString()
      else delete done[itemId]
      saveDb()
      return { ...target, completed: itemId in done, completed_at: done[itemId] ?? null }
    },
  ],
  ['GET', /^\/lessons$/, () => (currentUser(), LESSONS_SEED)],
  [
    'GET',
    /^\/credit\/overview$/,
    (): CreditOverview => {
      const user = currentUser()
      return user.tier === 'FREE'
        ? { preview: true, readiness_tier: 'NO_FILE', score_range: null, on_time_streak_months: 0, reported_months: 0 }
        : { preview: false, readiness_tier: 'NO_FILE', score_range: null, on_time_streak_months: 0, reported_months: 0 }
    },
  ],
]

export async function mockRequest<T>(path: string, options: RequestOptions): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS))
  const method = options.method ?? 'GET'
  for (const [routeMethod, pattern, handler] of routes) {
    const match = pattern.exec(path)
    if (routeMethod === method && match) {
      return handler({ params: match.slice(1), body: options.body }) as T
    }
  }
  return fail(404, 'NOT_FOUND', `No mock for ${method} ${path}`)
}
