import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { isoDate, saveJson } from '@/lib/save-file'
import type { AccountDeleted, ConsentOut, ConsentUpdate, PrivacyExport } from '@/types/models'

export const CONSENTS_KEY = ['privacy', 'consents'] as const

export function useConsents() {
  return useQuery({
    queryKey: CONSENTS_KEY,
    staleTime: 0,
    queryFn: ({ signal }) => api.get<ConsentOut>('/privacy/consents', { signal }),
  })
}

/** Saves one consent change immediately: optimistic update, rollback on failure. */
export function useUpdateConsent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (change: ConsentUpdate) => api.patch<ConsentOut>('/privacy/consents', change),
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: CONSENTS_KEY })
      const previous = queryClient.getQueryData<ConsentOut>(CONSENTS_KEY)
      if (previous) {
        const next = { ...previous }
        for (const [key, value] of Object.entries(change)) {
          if (typeof value === 'boolean') Object.assign(next, { [key]: value })
        }
        queryClient.setQueryData(CONSENTS_KEY, next)
      }
      return { previous }
    },
    onError: (_error, _change, context) => {
      if (context?.previous) queryClient.setQueryData(CONSENTS_KEY, context.previous)
    },
    onSuccess: (saved) => queryClient.setQueryData(CONSENTS_KEY, saved),
  })
}

/** Fetches the full export and saves it as `landed-data-export-<YYYY-MM-DD>.json`. */
export function useExportData() {
  return useMutation({
    mutationFn: async () => {
      const data = await api.get<PrivacyExport>('/privacy/export')
      const filename = `landed-data-export-${isoDate()}.json`
      saveJson(filename, data)
      return filename
    },
  })
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: () => api.delete<AccountDeleted>('/privacy/account') })
}
