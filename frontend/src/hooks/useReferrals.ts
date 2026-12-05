import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api-client'
import type { ReferralSummary } from '@/types/models'

export const referralsKey = ['referrals'] as const

export function useReferrals() {
  const { user } = useAuth()
  // Keyed by user so a different account never sees a previous account's cached referrals.
  return useQuery({ queryKey: [...referralsKey, user?.id], queryFn: () => api.get<ReferralSummary>('/referrals') })
}
