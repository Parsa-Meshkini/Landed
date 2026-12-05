import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type {
  CreditAccountCreate,
  CreditAccountOut,
  CreditAccountUpdate,
  CreditOverview,
  CreditPaymentCreate,
  CreditPaymentOut,
} from '@/types/models'

export const creditOverviewKey = ['credit', 'overview'] as const

export function useCreditOverview() {
  return useQuery({
    queryKey: creditOverviewKey,
    queryFn: () => api.get<CreditOverview>('/credit/overview'),
    // Payments and plan changes happen elsewhere; never show a stale file when the page opens.
    refetchOnMount: 'always',
  })
}

export function useCreateCreditAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreditAccountCreate) => api.post<CreditAccountOut>('/credit/accounts', body),
    onSettled: () => qc.invalidateQueries({ queryKey: creditOverviewKey }),
  })
}

/** Edits or pauses an account. The cache is patched at once and rolled back if the call fails. */
export function useUpdateCreditAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: CreditAccountUpdate & { id: string }) =>
      api.patch<CreditAccountOut>(`/credit/accounts/${id}`, body),
    onMutate: async ({ id, ...changes }) => {
      await qc.cancelQueries({ queryKey: creditOverviewKey })
      const previous = qc.getQueryData<CreditOverview>(creditOverviewKey)
      if (previous) {
        qc.setQueryData<CreditOverview>(creditOverviewKey, {
          ...previous,
          accounts: previous.accounts.map((a) =>
            a.id === id ? { ...a, ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v != null)) } : a,
          ),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(creditOverviewKey, ctx.previous)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: creditOverviewKey }),
  })
}

/** Logs a monthly payment. The payment shows at once; the server then recomputes tier and trajectory. */
export function useLogCreditPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreditPaymentCreate) => api.post<CreditPaymentOut>('/credit/payments', body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: creditOverviewKey })
      const previous = qc.getQueryData<CreditOverview>(creditOverviewKey)
      if (previous) {
        const now = new Date().toISOString()
        const optimistic: CreditPaymentOut = {
          id: `optimistic-${body.credit_account_id}-${body.period_month}`,
          credit_account_id: body.credit_account_id,
          period_month: body.period_month,
          amount_cents: body.amount_cents,
          status: body.status ?? 'ON_TIME',
          reported_to_bureau: true,
          reported_at: now,
          created_at: now,
        }
        qc.setQueryData<CreditOverview>(creditOverviewKey, {
          ...previous,
          recent_payments: [optimistic, ...previous.recent_payments],
        })
      }
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(creditOverviewKey, ctx.previous)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: creditOverviewKey }),
  })
}
