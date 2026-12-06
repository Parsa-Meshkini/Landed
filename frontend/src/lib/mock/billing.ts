/**
 * Fake Stripe, Campus Pass and the referral ledger. Mirrors the real backend
 * (billing_service.py, campus_pass.py, referral_service.py, referral_summary.py):
 * same error codes, D3 (a referral is rewarded when the referee pays or redeems Campus Pass),
 * D4 (Campus Pass = 90 days of Plus; at `current_period_end` the plan reads as FREE).
 */
import type {
  CampusPassRedeemRequest,
  CampusPassRedeemResponse,
  CheckoutResponse,
  PlanSummary,
  PortalResponse,
  ReferralEntry,
  ReferralStatus,
  ReferralSummary,
  User,
  WebhookAck,
} from '@/types/models'
import { ADMIN_ID, currentUser, db, fail, featureState, newId, saveDb, setPlan, type MockRoute } from './db'

const DAY_MS = 86_400_000
const PLUS_DAYS = 30
const REWARD_DAYS_PER_MONTH = 30

interface CampusCodeRecord {
  school_name: string
  trial_days: number
  max_uses: number | null
  used_count: number
  active: boolean
  expires_at: string | null
}

interface ReferralRecord {
  id: string
  referrer_id: string
  /** Null for demo entries whose referee is not a mock account. */
  referee_id: string | null
  /** Already masked the way the API does it ("Aisha K."). */
  referee_display_name: string
  status: ReferralStatus
  reward_months: number
  created_at: string
}

export interface BillingState {
  campus: Record<string, CampusCodeRecord>
  /** userId -> campus code they redeemed (one Campus Pass per user, ever). */
  redeemed: Record<string, string>
  /** Users with a Stripe customer (created at first checkout). */
  customers: Record<string, true>
  /** Users with an active paid Stripe subscription. */
  stripeSubs: Record<string, true>
  referrals: ReferralRecord[]
  /** Users whose demo referrals were already seeded. */
  seeded: string[]
}

function initialState(): BillingState {
  const code = (school_name: string, max_uses: number | null = 500): CampusCodeRecord => ({
    school_name,
    trial_days: 90,
    max_uses,
    used_count: 0,
    active: true,
    expires_at: null,
  })
  return {
    campus: {
      'YORKU-K7QM-P4XD': code('York University'),
      'TMU-9RHT-B3WN': code('Toronto Metropolitan University'),
      'SENECA-5JZC-V8EK': code('Seneca Polytechnic'),
    },
    redeemed: {},
    customers: {},
    stripeSubs: {},
    referrals: [],
    seeded: [],
  }
}

/** The billing module's private state (also used by tests to tweak codes and referrals). */
export function billingState(): BillingState {
  return featureState<BillingState>('billing', initialState)
}

/** Test and dev helper: add a referral under a referrer, as if a friend had signed up with their code. */
export function addMockReferral(
  referrerId: string,
  displayName: string,
  status: ReferralStatus = 'PENDING',
  refereeId: string | null = null,
) {
  billingState().referrals.push({
    id: newId(),
    referrer_id: referrerId,
    referee_id: refereeId,
    referee_display_name: displayName,
    status,
    reward_months: 1,
    created_at: new Date().toISOString(),
  })
  saveDb()
}

/**
 * Swap in a new `User` object (never mutate in place) so React sees a changed reference when the
 * app re-reads the profile. Returns the new user.
 */
function applyPlan(user: User, plan: PlanSummary): User {
  const next: User = { ...user }
  setPlan(next, plan)
  db.users[user.id].user = next
  return next
}

function isPaid(plan: PlanSummary) {
  return plan.tier !== 'FREE'
}

/** D4: past `current_period_end` the plan reads as FREE (status CANCELED, end date kept). */
function expireIfNeeded(user: User): User {
  const plan = user.plan
  const end = plan.current_period_end ? Date.parse(plan.current_period_end) : null
  if (isPaid(plan) && end !== null && end <= Date.now()) {
    delete billingState().stripeSubs[user.id]
    return applyPlan(user, {
      tier: 'FREE',
      status: 'CANCELED',
      current_period_end: plan.current_period_end,
      is_plus: false,
      cancel_at_period_end: false,
    })
  }
  return user
}

function hasStripePlus(user: User) {
  return Boolean(billingState().stripeSubs[user.id]) && user.plan.tier === 'PLUS'
}

/** Local (non-Stripe) reward: add Plus days. Paying subscribers get a Stripe balance credit instead. */
function extendPlus(original: User, days: number) {
  const user = expireIfNeeded(original)
  if (hasStripePlus(user)) return
  const now = Date.now()
  const end = user.plan.current_period_end ? Date.parse(user.plan.current_period_end) : null
  const base = isPaid(user.plan) && end !== null && end > now ? end : now
  const next = new Date(base + days * DAY_MS).toISOString()
  if (user.plan.tier === 'FREE') {
    applyPlan(user, { tier: 'PLUS', status: 'TRIALING', current_period_end: next, is_plus: true, cancel_at_period_end: false })
  } else {
    applyPlan(user, { ...user.plan, current_period_end: next })
  }
}

/** D3, idempotent: reward both people once when the referee pays or redeems Campus Pass. */
function qualifyReferral(referee: User) {
  const referral = billingState().referrals.find((r) => r.referee_id === referee.id && r.status === 'PENDING')
  if (!referral) return
  referral.status = 'QUALIFIED'
  const referrer = db.users[referral.referrer_id]?.user
  for (const user of [referrer, db.users[referee.id].user]) {
    if (user) extendPlus(user, referral.reward_months * REWARD_DAYS_PER_MONTH)
  }
  referral.status = 'REWARDED'
}

function maskName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Landed member'
  if (parts.length === 1) return parts[0]
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
}

function seedDemoReferrals(userId: string) {
  const state = billingState()
  if (userId !== ADMIN_ID || state.seeded.includes(userId)) return
  state.seeded.push(userId)
  const at = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY_MS).toISOString()
  const demo: Array<[string, ReferralStatus, number]> = [
    ['Priya S.', 'PENDING', 2],
    ['Daniel M.', 'REWARDED', 9],
    [maskName('Aisha Khan'), 'REWARDED', 21],
  ]
  for (const [name, status, daysAgo] of demo) {
    state.referrals.push({
      id: newId(),
      referrer_id: userId,
      referee_id: null,
      referee_display_name: name,
      status,
      reward_months: 1,
      created_at: at(daysAgo),
    })
  }
  saveDb()
}

function referralSummary(user: User): ReferralSummary {
  seedDemoReferrals(user.id)
  const entries: ReferralEntry[] = billingState()
    .referrals.filter((r) => r.referrer_id === user.id)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map(({ id, referee_display_name, status, reward_months, created_at }) => ({
      id,
      referee_display_name,
      status,
      reward_months,
      created_at,
    }))
  return {
    referral_code: user.referral_code,
    share_url: `${window.location.origin}/signup?ref=${user.referral_code}`,
    total_referred: entries.length,
    qualified: entries.filter((e) => e.status !== 'PENDING').length,
    rewarded_months: entries.filter((e) => e.status === 'REWARDED').reduce((sum, e) => sum + e.reward_months, 0),
    referrals: entries,
  }
}

export const routes: MockRoute[] = [
  [
    'POST',
    /^\/billing\/checkout$/,
    (): CheckoutResponse => {
      const user = expireIfNeeded(currentUser())
      if (hasStripePlus(user)) {
        fail(409, 'ALREADY_SUBSCRIBED', 'You already have an active Landed Plus subscription')
      }
      const state = billingState()
      state.customers[user.id] = true
      state.stripeSubs[user.id] = true
      // The real flow updates the plan from the Stripe webhook; the mock applies it straight away.
      const updated = applyPlan(user, {
        tier: 'PLUS',
        status: 'ACTIVE',
        current_period_end: new Date(Date.now() + PLUS_DAYS * DAY_MS).toISOString(),
        is_plus: true,
        cancel_at_period_end: false,
      })
      qualifyReferral(updated)
      saveDb()
      return { url: '/settings?checkout=success' }
    },
  ],
  [
    'POST',
    /^\/billing\/portal$/,
    (): PortalResponse => {
      const user = currentUser()
      if (!billingState().customers[user.id]) {
        fail(404, 'NO_BILLING_ACCOUNT', 'No billing account yet. Upgrade to Landed Plus first.')
      }
      return { url: '/settings' }
    },
  ],
  [
    'POST',
    /^\/billing\/webhook$/,
    (): WebhookAck => ({ received: true }),
  ],
  [
    'POST',
    /^\/billing\/campus-pass$/,
    ({ body }): CampusPassRedeemResponse => {
      const current = currentUser()
      const raw = (body as CampusPassRedeemRequest | undefined)?.code
      if (typeof raw !== 'string' || raw.length < 3 || raw.length > 32) {
        fail(422, 'VALIDATION_ERROR', 'Code must be 3 to 32 characters.')
      }
      const code = raw.trim().toUpperCase()
      const state = billingState()
      const user = expireIfNeeded(current)

      // A signup-time campus code (core mock) has no ledger row but still counts as redeemed.
      if (state.redeemed[user.id] || user.plan.tier === 'CAMPUS_PASS') {
        fail(409, 'CAMPUS_PASS_ALREADY_USED', 'A Campus Pass was already redeemed')
      }
      if (hasStripePlus(user)) {
        fail(409, 'ALREADY_PLUS', 'You already have an active Landed Plus subscription')
      }
      const campus = state.campus[code]
      if (!campus || !campus.active) fail(404, 'CAMPUS_CODE_INVALID', "That Campus Pass code isn't valid")
      const expired = campus.expires_at !== null && Date.parse(campus.expires_at) <= Date.now()
      const full = campus.max_uses !== null && campus.used_count >= campus.max_uses
      if (expired || full) {
        fail(409, 'CAMPUS_CODE_UNAVAILABLE', 'That Campus Pass code has expired or reached its limit')
      }

      campus.used_count += 1
      state.redeemed[user.id] = code
      const trialEndsAt = new Date(Date.now() + campus.trial_days * DAY_MS).toISOString()
      const updated = applyPlan(user, {
        tier: 'CAMPUS_PASS',
        status: 'TRIALING',
        current_period_end: trialEndsAt,
        is_plus: true,
        cancel_at_period_end: false,
      })
      qualifyReferral(updated)
      saveDb()
      return { school_name: campus.school_name, trial_ends_at: trialEndsAt, plan: db.users[user.id].user.plan }
    },
  ],
  [
    'GET',
    /^\/referrals$/,
    (): ReferralSummary => {
      const user = expireIfNeeded(currentUser())
      return referralSummary(user)
    },
  ],
]
