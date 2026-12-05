/**
 * Owned by P-3.1 (credit builder). Minimal contract-faithful GET /credit/overview so the
 * dashboard renders; P-3.1 adds accounts, payments, trajectory and factors.
 */
import type { CreditOverview } from '@/types/models'
import { currentUser, type MockRoute } from './db'

export function emptyOverview(overrides: Partial<CreditOverview> = {}): CreditOverview {
  return {
    is_plus: true,
    preview: false,
    readiness_tier: 'NO_FILE',
    score_low: null,
    score_high: null,
    on_time_streak: 0,
    months_reported: 0,
    on_time_rate: 0,
    accounts: [],
    recent_payments: [],
    trajectory: [],
    factors: [],
    bureau_badge: 'Simulated Bureau Reporting — Partner Integration Ready for Equifax/TransUnion',
    ...overrides,
  }
}

export const routes: MockRoute[] = [
  [
    'GET',
    /^\/credit\/overview$/,
    () => {
      const { plan } = currentUser()
      return plan.is_plus ? emptyOverview() : emptyOverview({ is_plus: false, preview: true, readiness_tier: 'BUILDING' })
    },
  ],
]
