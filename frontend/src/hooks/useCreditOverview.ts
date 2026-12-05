import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { CreditOverview } from '@/types/models'

export const creditOverviewKey = ['credit', 'overview'] as const

export function useCreditOverview() {
  return useQuery({
    queryKey: creditOverviewKey,
    queryFn: () => api.get<CreditOverview>('/credit/overview'),
  })
}
