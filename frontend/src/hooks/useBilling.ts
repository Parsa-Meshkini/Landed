import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, api } from '@/lib/api-client'
import type { CampusPassRedeemResponse, CheckoutResponse, PortalResponse } from '@/types/models'

export function useCheckout() {
  return useMutation({ mutationFn: () => api.post<CheckoutResponse>('/billing/checkout') })
}

export function usePortal() {
  return useMutation({ mutationFn: () => api.post<PortalResponse>('/billing/portal') })
}

export function useRedeemCampusPass() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => api.post<CampusPassRedeemResponse>('/billing/campus-pass', { code }),
    // Redeeming can qualify a pending referral (D3).
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['referrals'] }),
  })
}

const KNOWN_CODES = [
  'ALREADY_SUBSCRIBED',
  'BILLING_NOT_CONFIGURED',
  'STRIPE_ERROR',
  'NO_BILLING_ACCOUNT',
  'CAMPUS_CODE_INVALID',
  'CAMPUS_CODE_UNAVAILABLE',
  'CAMPUS_PASS_ALREADY_USED',
  'ALREADY_PLUS',
  'RATE_LIMITED',
] as const

/** i18n key (under `settingsPage.errors`) for a billing or Campus Pass failure. */
export function billingErrorKey(error: unknown): string {
  if (error instanceof ApiError) {
    if ((KNOWN_CODES as readonly string[]).includes(error.code)) return `settingsPage.errors.${error.code}`
    if (error.status === 429) return 'settingsPage.errors.RATE_LIMITED'
    if (error.status === 422) return 'settingsPage.errors.invalidFormat'
  }
  return 'settingsPage.errors.generic'
}
