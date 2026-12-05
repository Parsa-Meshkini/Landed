import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { PartnerCategory, PartnerClickResponse, PartnerListResponse } from '@/types/models'

export type PartnerFilter = PartnerCategory | 'ALL'

export const partnersKey = (filter: PartnerFilter) => ['partners', filter] as const

/** Active offers (featured first). `ALL` sends no category filter. */
export function usePartners(filter: PartnerFilter) {
  return useQuery({
    queryKey: partnersKey(filter),
    queryFn: () =>
      api.get<PartnerListResponse>('/partners', { query: filter === 'ALL' ? undefined : { category: filter } }),
  })
}

/** Logs one click for an offer. */
export function usePartnerClick(offerId: string) {
  return useMutation({ mutationFn: () => api.post<PartnerClickResponse>(`/partners/${offerId}/click`) })
}
