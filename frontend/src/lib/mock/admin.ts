/**
 * Owned by P-5.2 (admin: GET /admin/kpis). Mirrors `admin_service.compute_kpis`: the four Group 9
 * Year-1 SMART KPIs plus campus-pass, referral and partner-click breakdowns. ADMIN only (403).
 *
 * Other features keep their state in `featureState` bags this module does not own, so those reads
 * are defensive: anything missing counts as zero.
 */
import type { AdminKpis, CampusPassBreakdown, KpiMetric, PartnerClickCount, ReferralBreakdown } from '@/types/models'
import { db, requireAdmin, type MockRoute } from './db'

const SIGNUPS_TARGET = 5000
const PLUS_CONVERSION_TARGET = 10
const DAY90_RETENTION_TARGET = 40
const ACTIVE_PARTNERS_TARGET = 5

/** Seeded campus codes (same codes the real seed and the core mock accept), with demo redemptions. */
const CAMPUS_SEED: CampusPassBreakdown[] = [
  { code: 'YORKU-K7QM-P4XD', school_name: 'York University', used_count: 128, active: true, expires_at: null, status: 'active' },
  { code: 'TMU-9RHT-B3WN', school_name: 'Toronto Metropolitan University', used_count: 64, active: true, expires_at: null, status: 'active' },
  { code: 'SENECA-5JZC-V8EK', school_name: 'Seneca Polytechnic', used_count: 31, active: true, expires_at: null, status: 'active' },
  { code: 'YORK2026', school_name: 'York University', used_count: 12, active: false, expires_at: null, status: 'retired' },
]

/** Demo partner offers (fictional, like the real seed). Used when the partners mock keeps none. */
const PARTNER_SEED = [
  { id: '00000000-0000-4000-8000-0000000000b1', name: 'Maple Bank Newcomer Chequing', clicks: 57 },
  { id: '00000000-0000-4000-8000-0000000000b2', name: 'Northern Mobile Starter Plan', clicks: 41 },
  { id: '00000000-0000-4000-8000-0000000000b3', name: 'Harbour Housing Rentals', clicks: 23 },
]

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0)

function metric(key: KpiMetric['key'], label: string, value: number, target: number, unit: KpiMetric['unit']): KpiMetric {
  const progress = target ? Math.min(100, (value / target) * 100) : 0
  return { key, label, value, target, unit, progress_percent: Math.round(progress * 10) / 10 }
}

/** Flatten a feature bag into rows: an array as-is, or the arrays held under per-user keys. */
function rows(key: string): Array<Record<string, unknown>> {
  const bag = db.feature[key]
  if (Array.isArray(bag)) return bag as Array<Record<string, unknown>>
  if (bag && typeof bag === 'object') {
    return Object.values(bag).flatMap((v) => (Array.isArray(v) ? (v as Array<Record<string, unknown>>) : []))
  }
  return []
}

function referrals(): ReferralBreakdown {
  const out: ReferralBreakdown = { pending: 0, qualified: 0, rewarded: 0 }
  for (const r of rows('referrals')) {
    const status = String(r.status ?? '').toLowerCase()
    if (status === 'pending' || status === 'qualified' || status === 'rewarded') out[status] += 1
  }
  return out
}

function partnerClicks(): PartnerClickCount[] {
  const bag = db.feature.partners as { offers?: Array<{ id: string; name: string }>; clicks?: Array<{ offer_id?: string }> } | undefined
  const offers = Array.isArray(bag?.offers) ? bag.offers : null
  const clicks = Array.isArray(bag?.clicks) ? bag.clicks : []
  const list: PartnerClickCount[] = offers
    ? offers.map((o) => ({ offer_id: o.id, name: o.name, clicks: clicks.filter((c) => c.offer_id === o.id).length }))
    : PARTNER_SEED.map((o) => ({ offer_id: o.id, name: o.name, clicks: o.clicks }))
  return list.sort((a, b) => b.clicks - a.clicks || a.name.localeCompare(b.name))
}

export function computeKpis(): AdminKpis {
  const users = Object.values(db.users).map((r) => r.user).filter((u) => u.role === 'USER')
  const signups = users.length
  // A paid Plus plan only: Campus Pass and referral-reward Plus do not count toward conversion.
  const paidPlus = users.filter((u) => u.plan.tier === 'PLUS' && u.plan.status === 'ACTIVE').length
  // The mock keeps no last-active timestamps, so nobody counts as retained past day 90.
  const rank = { active: 0, expired: 1, retired: 2 } as const
  const campus = [...CAMPUS_SEED].sort(
    (a, b) => rank[a.status] - rank[b.status] || b.used_count - a.used_count || a.code.localeCompare(b.code),
  )
  const partnerCount = partnerClicks().length
  const schools = new Set(
    campus.filter((c) => c.status === 'active').map((c) => c.school_name.trim().toLowerCase()),
  )

  return {
    generated_at: new Date().toISOString(),
    kpis: [
      metric('signups', 'Total sign-ups', signups, SIGNUPS_TARGET, 'count'),
      metric('plus_conversion', 'Free → Plus conversion', percent(paidPlus, signups), PLUS_CONVERSION_TARGET, 'percent'),
      metric('day90_retention', 'Day-90 active retention', 0, DAY90_RETENTION_TARGET, 'percent'),
      metric('active_partners', 'Active campus & settlement partners', schools.size + partnerCount, ACTIVE_PARTNERS_TARGET, 'count'),
    ],
    campus_pass: campus,
    referrals: referrals(),
    partner_clicks: partnerClicks(),
  }
}

export const routes: MockRoute[] = [
  [
    'GET',
    /^\/admin\/kpis$/,
    () => {
      requireAdmin()
      return computeKpis()
    },
  ],
]
