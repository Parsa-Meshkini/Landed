import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { downloadAuthenticated } from '@/lib/download'
import type { LandlordReportCreate, LandlordReportList, LandlordReportOut, ReportVerifyResponse } from '@/types/models'

export const reportsKey = ['reports', 'landlord'] as const

export function useReports() {
  return useQuery({
    queryKey: reportsKey,
    queryFn: () => api.get<LandlordReportList>('/reports/landlord'),
    // Report data is personal: drop it from the cache when the page unmounts.
    gcTime: 0,
  })
}

export function useCreateReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (expiresInDays: LandlordReportCreate['expires_in_days']) =>
      api.post<LandlordReportOut>('/reports/landlord', { expires_in_days: expiresInDays }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: reportsKey }),
  })
}

export function useRevokeReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/reports/landlord/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: reportsKey }),
  })
}

export function useDownloadReportPdf() {
  return useMutation({
    mutationFn: (report: LandlordReportOut) =>
      downloadAuthenticated(
        `/reports/landlord/${report.id}/pdf`,
        `landed-credit-progress-${report.snapshot.verification_id}.pdf`,
      ),
  })
}

/** Public: no bearer token, no refresh retry. A 404 means the link is invalid. */
export function useVerifyReport(token: string) {
  return useQuery({
    queryKey: ['reports', 'verify', token],
    queryFn: () => api.get<ReportVerifyResponse>(`/reports/verify/${encodeURIComponent(token)}`, { auth: false }),
    retry: false,
    gcTime: 0,
  })
}
