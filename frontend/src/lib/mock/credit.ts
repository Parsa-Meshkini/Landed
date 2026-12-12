/**
 * Owned by P-3.1 (credit builder). A faithful port of the real backend
 * (`credit_engine.py`, `credit_service.py`, `api/v1/credit.py`): same readiness tiers, estimated
 * score ranges, streaks, factors, 12-month trajectory, Plus gating and error codes.
 * Free users get a read-only sample (`preview: true`); writes need Plus / Campus Pass (403 PLUS_REQUIRED).
 */
import type {
  CreditAccountCreate,
  CreditAccountOut,
  CreditAccountType,
  CreditOverview,
  CreditPaymentCreate,
  CreditPaymentOut,
  ReadinessFactor,
  ReadinessTier,
  TrajectoryPoint,
} from '@/types/models'
import { currentUser, fail, featureState, newId, saveDb, type MockRoute } from './db'

export const BUREAU_BADGE = 'Not reported to credit bureaus yet: payments are logged in Landed and not sent to Equifax or TransUnion'
export const CANADIAN_CARRIERS = [
  'Rogers', 'Bell', 'Telus', 'Fido', 'Koodo', 'Virgin Plus', 'Freedom', 'Public Mobile', 'Chatr',
] as const
const SECURED_MIN_CENTS = 2500
const SECURED_MAX_CENTS = 10_000
const RECENT_PAYMENTS = 12
const SCORE_MIN = 300
const SCORE_MAX = 900
const MIN_BAND = 50
const HORIZON = 12

// --------------------------------------------------------------------------- engine
interface PaymentRecord {
  period_month: string
  status: string
  account_type: CreditAccountType
}

interface Snapshot {
  tier: ReadinessTier
  score: [number, number] | null
  streak: number
  months: number
  rate: number
  types: number
  firstMonth: number | null
  lateLast6: boolean
}

const monthIndex = (p: string) => {
  const [y, m] = p.split('-')
  return Number(y) * 12 + Number(m) - 1
}
const monthStr = (i: number) => `${String(Math.floor(i / 12)).padStart(4, '0')}-${String((i % 12) + 1).padStart(2, '0')}`
const todayMonth = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth()

/** Python-style round(): halves go to the even neighbour. */
function roundHalfEven(x: number): number {
  const r = Math.round(x)
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r
}
const round5 = (x: number) => 5 * roundHalfEven(x / 5)
const clamp = (x: number) => Math.max(SCORE_MIN, Math.min(SCORE_MAX, x))

function score(months: number, streak: number, types: number, lates12: number): [number, number] {
  const m = Math.min(months, 12)
  const s = Math.min(streak, 12)
  const mid = 580 + 10 * m + 5 * s + 20 * Math.max(types - 1, 0) - 50 * lates12
  const half = Math.max(25, 80 - 7 * m) + 15 * lates12
  let low = clamp(round5(mid - half))
  let high = clamp(round5(mid + half))
  if (high - low < MIN_BAND) {
    if (low === SCORE_MIN) high = SCORE_MIN + MIN_BAND
    else low = SCORE_MAX - MIN_BAND
  }
  return [low, high]
}

function evaluate(records: PaymentRecord[], now: number): Snapshot {
  const reported = records
    .filter((r) => (r.status === 'ON_TIME' || r.status === 'LATE') && monthIndex(r.period_month) <= now)
    .map((r) => ({ idx: monthIndex(r.period_month), status: r.status, type: r.account_type }))
  const months = new Map<number, boolean>()
  for (const r of reported) months.set(r.idx, (months.get(r.idx) ?? true) && r.status === 'ON_TIME')
  const total = reported.length
  const onTime = reported.filter((r) => r.status === 'ON_TIME').length
  const rate = total ? Math.round((onTime / total) * 10_000) / 10_000 : 0
  const types = new Set(reported.map((r) => r.type)).size

  let streak = 0
  if (months.size) {
    let cursor = Math.max(...months.keys())
    while (months.get(cursor) === true) {
      streak += 1
      cursor -= 1
    }
  }
  const lateMonths = [...months].filter(([, ok]) => !ok).map(([m]) => m)
  const lateLast6 = lateMonths.some((m) => now - m < 6)
  const lates12 = lateMonths.filter((m) => now - m < 12).length
  const n = months.size

  let tier: ReadinessTier
  if (n === 0) tier = 'NO_FILE'
  else if (n <= 2) tier = 'THIN_FILE'
  else if (n >= 6 && rate >= 0.95 && !lateLast6 && (types >= 2 || streak >= 6)) tier = 'CREDIT_READY'
  else tier = 'BUILDING'

  return {
    tier,
    score: n === 0 ? null : score(n, streak, types, lates12),
    streak,
    months: n,
    rate,
    types,
    firstMonth: n ? Math.min(...months.keys()) : null,
    lateLast6,
  }
}

function factorsFor(snap: Snapshot, active: Set<CreditAccountType>, now: number): ReadinessFactor[] {
  const f = (key: ReadinessFactor['key'], impact: ReadinessFactor['impact'], value: string): ReadinessFactor => ({
    key,
    label_key: `credit.factors.${key}`,
    impact,
    value,
  })
  const streakImpact = snap.streak >= 3 ? 'positive' : snap.streak >= 1 || snap.months === 0 ? 'neutral' : 'negative'
  const tradelineImpact = snap.types >= 2 ? 'positive' : snap.types === 1 ? 'neutral' : 'negative'
  let utilImpact: ReadinessFactor['impact']
  let utilValue: string
  if (snap.lateLast6) [utilImpact, utilValue] = ['negative', 'Recent late payment']
  else if (active.has('SECURED_LINE')) [utilImpact, utilValue] = ['positive', 'Secured line in good standing']
  else [utilImpact, utilValue] = ['neutral', 'No revolving credit line']
  const age = snap.firstMonth === null ? 0 : now - snap.firstMonth + 1
  const ageImpact = age >= 6 ? 'positive' : age >= 3 ? 'neutral' : 'negative'
  return [
    f('on_time_streak', streakImpact, `${snap.streak} months`),
    f('reported_tradelines', tradelineImpact, String(snap.types)),
    f('utilization_health', utilImpact, utilValue),
    f('file_age', ageImpact, `${age} months`),
  ]
}

function trajectoryFor(
  records: PaymentRecord[],
  active: Set<CreditAccountType>,
  now: number,
  first: number | null,
): TrajectoryPoint[] {
  const start = first ?? now
  const points: TrajectoryPoint[] = []
  for (let idx = start; idx <= now; idx++) {
    const s = evaluate(records, idx)
    points.push({ month_index: idx - start, period_month: monthStr(idx), tier: s.tier, score_range: s.score, projected: false })
  }
  const reportedMonths = new Set(
    records.filter((r) => r.status === 'ON_TIME' || r.status === 'LATE').map((r) => monthIndex(r.period_month)),
  )
  const projTypes: CreditAccountType[] = active.size ? [...active].sort() : ['PHONE_BILL']
  const synthetic: PaymentRecord[] = []
  const add = (idx: number) =>
    projTypes.forEach((t) => synthetic.push({ period_month: monthStr(idx), status: 'ON_TIME', account_type: t }))
  if (!reportedMonths.has(now)) add(now)
  for (let idx = now + 1; idx <= start + HORIZON; idx++) {
    add(idx)
    const s = evaluate([...records, ...synthetic], idx)
    points.push({ month_index: idx - start, period_month: monthStr(idx), tier: s.tier, score_range: s.score, projected: true })
  }
  return points
}

function computeOverview(
  records: PaymentRecord[],
  active: Set<CreditAccountType>,
  today: Date,
  extra: Pick<CreditOverview, 'is_plus' | 'preview' | 'accounts' | 'recent_payments'>,
): CreditOverview {
  const now = todayMonth(today)
  const snap = evaluate(records, now)
  return {
    ...extra,
    readiness_tier: snap.tier,
    score_range: snap.score,
    on_time_streak_months: snap.streak,
    reported_months: snap.months,
    on_time_rate: snap.rate,
    trajectory: trajectoryFor(records, active, now, snap.firstMonth),
    factors: factorsFor(snap, active, now),
    bureau_badge: BUREAU_BADGE,
  }
}

/** Fixed sample for Free users: a Fido phone bill with 3 on-time months. Never real user data. */
function sampleOverview(today = new Date()): CreditOverview {
  const now = todayMonth(today)
  const records: PaymentRecord[] = [0, 1, 2].map((i) => ({
    period_month: monthStr(now - i),
    status: 'ON_TIME',
    account_type: 'PHONE_BILL',
  }))
  return computeOverview(records, new Set<CreditAccountType>(['PHONE_BILL']), today, {
    is_plus: false,
    preview: true,
    accounts: [],
    recent_payments: [],
  })
}

/** Used by the dashboard-era callers and tests: a minimal, empty Plus overview. */
export function emptyOverview(overrides: Partial<CreditOverview> = {}): CreditOverview {
  return {
    is_plus: true,
    preview: false,
    readiness_tier: 'NO_FILE',
    score_range: null,
    on_time_streak_months: 0,
    reported_months: 0,
    on_time_rate: 0,
    accounts: [],
    recent_payments: [],
    trajectory: [],
    factors: [],
    bureau_badge: BUREAU_BADGE,
    ...overrides,
  }
}

// --------------------------------------------------------------------------- state & validation
interface CreditState {
  accounts: Record<string, CreditAccountOut[]>
  payments: Record<string, CreditPaymentOut[]>
}

const state = () => featureState<CreditState>('credit', () => ({ accounts: {}, payments: {} }))

function requirePlus() {
  const user = currentUser()
  if (!user.plan.is_plus) fail(403, 'PLUS_REQUIRED', 'This feature needs Landed Plus or a Campus Pass')
  return user
}

function validationError(message: string): never {
  return fail(422, 'VALIDATION_ERROR', message)
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

function canonicalProvider(type: CreditAccountType, raw: string): string {
  const provider = raw.trim()
  if (type === 'PHONE_BILL') {
    const found = CANADIAN_CARRIERS.find((c) => c.toLowerCase() === provider.split(/\s+/).join(' ').toLowerCase())
    if (!found) fail(422, 'UNSUPPORTED_CARRIER', `Carrier must be one of: ${CANADIAN_CARRIERS.join(', ')}`)
    return found
  }
  if (!provider) validationError('provider_name must not be blank')
  return provider
}

function checkAmount(type: CreditAccountType, cents: number) {
  if (type === 'SECURED_LINE' && !(cents >= SECURED_MIN_CENTS && cents <= SECURED_MAX_CENTS))
    fail(422, 'INVALID_SECURED_AMOUNT', 'Secured credit line plans must be $25–$100 per month')
}

/** Tests only: pretend an account was added `months` months ago, so past months can be logged. */
export function backdateMockCreditAccount(id: string, months: number): void {
  const now = new Date()
  const started = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1))
  for (const list of Object.values(state().accounts)) {
    const account = list.find((a) => a.id === id)
    if (account) account.started_at = started.toISOString()
  }
}

function findAccount(userId: string, id: string): CreditAccountOut {
  const account = (state().accounts[userId] ?? []).find((a) => a.id === id)
  if (!account) fail(404, 'CREDIT_ACCOUNT_NOT_FOUND', 'Credit account not found')
  return account
}

function overviewFor(userId: string): CreditOverview {
  const accounts = state().accounts[userId] ?? []
  const payments = [...(state().payments[userId] ?? [])].sort(
    (a, b) => b.period_month.localeCompare(a.period_month) || b.created_at.localeCompare(a.created_at),
  )
  const types = new Map(accounts.map((a) => [a.id, a.type]))
  const records = payments.flatMap((p) => {
    const type = types.get(p.credit_account_id)
    return type ? [{ period_month: p.period_month, status: p.status, account_type: type }] : []
  })
  const active = new Set(accounts.filter((a) => a.active).map((a) => a.type))
  return computeOverview(records, active, new Date(), {
    is_plus: true,
    preview: false,
    accounts: accounts.map((a) => ({ ...a })),
    recent_payments: payments.slice(0, RECENT_PAYMENTS).map((p) => ({ ...p })),
  })
}

export const routes: MockRoute[] = [
  [
    'GET',
    /^\/credit\/overview$/,
    () => {
      const user = currentUser()
      return user.plan.is_plus ? overviewFor(user.id) : sampleOverview()
    },
  ],
  [
    'POST',
    /^\/credit\/accounts$/,
    ({ body }) => {
      const user = requirePlus()
      const b = (body ?? {}) as Partial<CreditAccountCreate>
      if (b.type !== 'PHONE_BILL' && b.type !== 'SECURED_LINE') validationError('Invalid account type')
      if (typeof b.provider_name !== 'string' || b.provider_name.length < 1 || b.provider_name.length > 80)
        validationError('provider_name must be 1-80 characters')
      if (!isInt(b.monthly_amount_cents, 100, 100_000)) validationError('monthly_amount_cents must be 100-100000')
      if (!isInt(b.billing_day, 1, 28)) validationError('billing_day must be 1-28')
      const provider = canonicalProvider(b.type, b.provider_name)
      checkAmount(b.type, b.monthly_amount_cents)
      const account: CreditAccountOut = {
        id: newId(),
        type: b.type,
        provider_name: provider,
        monthly_amount_cents: b.monthly_amount_cents,
        billing_day: b.billing_day,
        active: true,
        started_at: new Date().toISOString(),
      }
      ;(state().accounts[user.id] ??= []).push(account)
      saveDb()
      return { ...account }
    },
  ],
  [
    'PATCH',
    /^\/credit\/accounts\/([^/]+)$/,
    ({ params, body }) => {
      const user = requirePlus()
      const account = findAccount(user.id, params[0])
      const b = (body ?? {}) as Record<string, unknown>
      if ('provider_name' in b && b.provider_name != null &&
        (typeof b.provider_name !== 'string' || b.provider_name.length < 1 || b.provider_name.length > 80))
        validationError('provider_name must be 1-80 characters')
      if ('monthly_amount_cents' in b && b.monthly_amount_cents != null && !isInt(b.monthly_amount_cents, 100, 100_000))
        validationError('monthly_amount_cents must be 100-100000')
      if ('billing_day' in b && b.billing_day != null && !isInt(b.billing_day, 1, 28))
        validationError('billing_day must be 1-28')
      if ('active' in b && b.active != null && typeof b.active !== 'boolean') validationError('active must be a boolean')
      if (typeof b.provider_name === 'string') account.provider_name = canonicalProvider(account.type, b.provider_name)
      if (typeof b.monthly_amount_cents === 'number') {
        checkAmount(account.type, b.monthly_amount_cents)
        account.monthly_amount_cents = b.monthly_amount_cents
      }
      if (typeof b.billing_day === 'number') account.billing_day = b.billing_day
      if (typeof b.active === 'boolean') account.active = b.active
      saveDb()
      return { ...account }
    },
  ],
  [
    'POST',
    /^\/credit\/payments$/,
    ({ body }) => {
      const user = requirePlus()
      const b = (body ?? {}) as Partial<CreditPaymentCreate>
      if (typeof b.credit_account_id !== 'string') validationError('credit_account_id is required')
      if (typeof b.period_month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(b.period_month))
        validationError('period_month must be YYYY-MM')
      if (!isInt(b.amount_cents, 0, 100_000)) validationError('amount_cents must be 0-100000')
      const status = b.status ?? 'ON_TIME'
      if (status !== 'ON_TIME' && status !== 'LATE') validationError('status must be ON_TIME or LATE')
      const account = findAccount(user.id, b.credit_account_id)
      if (!account.active)
        fail(409, 'CREDIT_ACCOUNT_INACTIVE', 'This credit account is paused; reactivate it to log payments')
      const now = new Date()
      if (monthIndex(b.period_month) > todayMonth(now))
        fail(422, 'INVALID_PERIOD', "Payments can't be logged for a future month")
      if (monthIndex(b.period_month) < todayMonth(new Date(account.started_at)))
        fail(422, 'INVALID_PERIOD', "Payments can't be logged for months before this account was added")
      const list = (state().payments[user.id] ??= [])
      if (list.some((p) => p.credit_account_id === account.id && p.period_month === b.period_month))
        fail(409, 'PAYMENT_ALREADY_LOGGED', 'A payment is already logged for this account and month')
      const iso = now.toISOString()
      const payment: CreditPaymentOut = {
        id: newId(),
        credit_account_id: account.id,
        period_month: b.period_month,
        amount_cents: b.amount_cents,
        status,
        reported_to_bureau: true,
        reported_at: iso,
        created_at: iso,
      }
      list.push(payment)
      saveDb()
      return { ...payment }
    },
  ],
]
