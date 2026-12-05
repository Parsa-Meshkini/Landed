import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { summarize } from '@/components/budget/budget-utils'
import type { BudgetEntryCreate, BudgetEntryOut, BudgetSummary } from '@/types/models'

export const budgetKey = (month: string) => ['budget', month] as const

export function useBudget(month: string) {
  return useQuery({
    queryKey: budgetKey(month),
    queryFn: () => api.get<BudgetSummary>('/budget', { query: { month } }),
  })
}

interface Snapshot {
  previous: BudgetSummary | undefined
}

/** Adds an entry; the list, totals and chart update immediately and roll back on error. */
export function useAddEntry(month: string) {
  const qc = useQueryClient()
  return useMutation<BudgetEntryOut, Error, BudgetEntryCreate, Snapshot>({
    mutationFn: (body) => api.post<BudgetEntryOut>('/budget', body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: budgetKey(month) })
      const previous = qc.getQueryData<BudgetSummary>(budgetKey(month))
      if (previous && body.month === month) {
        const temp: BudgetEntryOut = {
          id: `pending-${Date.now()}`,
          month: body.month,
          category: body.category,
          entry_type: body.entry_type,
          amount_cents: body.amount_cents,
          label: body.label?.trim() || null,
          created_at: new Date().toISOString(),
        }
        qc.setQueryData(budgetKey(month), summarize(month, [temp, ...previous.entries]))
      }
      return { previous }
    },
    onError: (_error, _body, context) => {
      if (context?.previous) qc.setQueryData(budgetKey(month), context.previous)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: budgetKey(month) }),
  })
}

/** Deletes an entry with an optimistic removal. */
export function useDeleteEntry(month: string) {
  const qc = useQueryClient()
  return useMutation<void, Error, string, Snapshot>({
    mutationFn: (id) => api.delete<void>(`/budget/${id}`),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: budgetKey(month) })
      const previous = qc.getQueryData<BudgetSummary>(budgetKey(month))
      if (previous) {
        qc.setQueryData(budgetKey(month), summarize(month, previous.entries.filter((e) => e.id !== id)))
      }
      return { previous }
    },
    onError: (_error, _id, context) => {
      if (context?.previous) qc.setQueryData(budgetKey(month), context.previous)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: budgetKey(month) }),
  })
}
