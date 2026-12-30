/**
 * Owned by P-5.2 (privacy: /privacy/consents, /privacy/export, /privacy/account). Mirrors
 * `privacy_service`: opt-out consent defaults (email reminders on), a right-of-access export and
 * right-of-erasure that removes the user, the session and every per-user row.
 *
 * The export bundles whatever other mock modules keep in `featureState` bags for this user,
 * read defensively (missing or oddly shaped state becomes an empty list).
 */
import type { AccountDeleted, ConsentOut, ConsentUpdate, PrivacyExport } from '@/types/models'
import { currentUser, db, featureState, saveDb, type MockRoute } from './db'

type ConsentState = Record<string, ConsentOut> // userId -> consents

const consents = () => featureState<ConsentState>('privacy', () => ({}))

function consentFor(userId: string): ConsentOut {
  const all = consents()
  return (all[userId] ??= {
    analytics_opt_in: false,
    partner_offers_opt_in: false,
    email_reminders: false,
    updated_at: new Date().toISOString(),
  })
}

/** Per-user list from another feature's bag (`bag[userId]` as an array), else empty. */
function listFor<T>(key: string, userId: string): T[] {
  const bag = db.feature[key]
  const value = bag && typeof bag === 'object' ? (bag as Record<string, unknown>)[userId] : undefined
  return Array.isArray(value) ? (value as T[]) : []
}

/** Per-user object from another feature's bag (`bag[userId]` as a record), else empty. */
function recordFor(key: string, userId: string): Record<string, Record<string, unknown>> {
  const bag = db.feature[key]
  const value = bag && typeof bag === 'object' ? (bag as Record<string, unknown>)[userId] : undefined
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Record<string, unknown>>)
    : {}
}

function buildExport(): PrivacyExport {
  const user = currentUser()
  const checklist = Object.entries(recordFor('checklist', user.id)).map(([itemId, p]) => ({
    item_slug: itemId,
    completed: true,
    completed_at: (p.completed_at as string | undefined) ?? null,
    notes: (p.notes as string | undefined) ?? null,
  }))
  const lessons = Object.entries(recordFor('lessons', user.id)).map(([lessonId, p]) => ({
    lesson_slug: lessonId,
    completed: Boolean(p.completed ?? true),
    quiz_score: (p.quiz_score as number | undefined) ?? null,
    completed_at: (p.completed_at as string | undefined) ?? null,
  }))
  return {
    exported_at: new Date().toISOString(),
    profile: user,
    plan: user.plan,
    consents: consentFor(user.id),
    checklist_progress: checklist,
    lesson_progress: lessons,
    credit_accounts: listFor('credit_accounts', user.id),
    credit_payments: listFor('credit_payments', user.id),
    landlord_reports: listFor('reports', user.id),
    budget_entries: listFor('budget', user.id),
    referrals: listFor('referrals', user.id),
    partner_clicks: listFor('partner_clicks', user.id),
  }
}

export const routes: MockRoute[] = [
  ['GET', /^\/privacy\/consents$/, () => consentFor(currentUser().id)],
  [
    'PATCH',
    /^\/privacy\/consents$/,
    ({ body }) => {
      const current = consentFor(currentUser().id)
      const update = (body ?? {}) as ConsentUpdate
      for (const key of ['analytics_opt_in', 'partner_offers_opt_in', 'email_reminders'] as const) {
        const value = update[key]
        if (value !== null && value !== undefined) current[key] = value
      }
      current.updated_at = new Date().toISOString()
      saveDb()
      return current
    },
  ],
  ['GET', /^\/privacy\/export$/, () => buildExport()],
  [
    'DELETE',
    /^\/privacy\/account$/,
    (): AccountDeleted => {
      const { id, tier } = currentUser()
      delete db.users[id]
      // Every per-user bag keyed by user id goes with the account.
      for (const bag of Object.values(db.feature)) {
        if (bag && typeof bag === 'object' && !Array.isArray(bag)) delete (bag as Record<string, unknown>)[id]
      }
      db.session.userId = null
      saveDb()
      return { subscription_cancellation: tier === 'PLUS' ? 'confirmed' : 'none' }
    },
  ],
]
