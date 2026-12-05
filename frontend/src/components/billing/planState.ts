import type { PlanSummary, SubscriptionTier } from '@/types/models'

export interface PlanView {
  tier: SubscriptionTier
  /** Set when a paid plan has ended (D4): the date it ended. */
  endedOn: string | null
  /** i18n key suffix under `settingsPage.plan.status`. */
  statusKey: string
  date: string | null
  canUpgrade: boolean
  canManage: boolean
}

/** What the plan card should say, treating a past `current_period_end` as FREE (D4). */
export function describePlan(plan: PlanSummary, now = Date.now()): PlanView {
  const end = plan.current_period_end ?? null
  const endMs = end ? Date.parse(end) : null
  const expired = plan.tier !== 'FREE' && endMs !== null && endMs <= now
  const ended = expired || (plan.tier === 'FREE' && plan.status === 'CANCELED' && end !== null)
  const tier = expired ? 'FREE' : plan.tier

  let statusKey = 'free'
  if (ended) statusKey = 'ended'
  else if (tier === 'PLUS') {
    if (plan.status === 'PAST_DUE') statusKey = 'pastDue'
    else if (plan.cancel_at_period_end && end) statusKey = 'cancels'
    else if (plan.status === 'TRIALING' && end) statusKey = 'plusUntil'
    else if (end) statusKey = 'renews'
    else statusKey = 'plusActive'
  } else if (tier === 'CAMPUS_PASS') statusKey = end ? 'campusUntil' : 'campusActive'

  return {
    tier,
    endedOn: ended ? end : null,
    statusKey,
    date: end,
    canUpgrade: tier !== 'PLUS' || plan.status === 'TRIALING',
    canManage: tier === 'PLUS' && plan.status !== 'TRIALING',
  }
}
