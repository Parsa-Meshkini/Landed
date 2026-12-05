import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api-client'
import type { AdminKpis } from '@/types/models'

export const ADMIN_KPIS_KEY = ['admin', 'kpis'] as const

/** Admin KPI snapshot. A 4xx (e.g. 403) is final and not retried: the page shows access denied. */
export function useAdminKpis() {
  return useQuery({
    queryKey: ADMIN_KPIS_KEY,
    staleTime: 0, // a KPI snapshot is always refetched on open
    queryFn: ({ signal }) => api.get<AdminKpis>('/admin/kpis', { signal }),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 1,
  })
}
