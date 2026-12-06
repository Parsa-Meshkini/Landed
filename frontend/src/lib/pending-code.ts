/**
 * A referral or Campus Pass code that arrived on a signup link (`/signup?ref=…` or
 * `/signup?campus=…`). The signup form itself has no code fields: the code is kept here
 * and prefilled on the onboarding "code" step, the single place where codes are entered.
 */
export type PendingCodeKind = 'campus_code' | 'referral_code'
export interface PendingCode {
  kind: PendingCodeKind
  code: string
}

const KEY = 'landed.pendingCode'

export function savePendingCode(params: URLSearchParams): void {
  const campus = params.get('campus')?.trim()
  const ref = params.get('ref')?.trim()
  const pending: PendingCode | null = campus
    ? { kind: 'campus_code', code: campus }
    : ref
      ? { kind: 'referral_code', code: ref }
      : null
  try {
    if (pending) sessionStorage.setItem(KEY, JSON.stringify(pending))
  } catch {
    /* storage unavailable (private mode): the user can still type the code */
  }
}

export function readPendingCode(): PendingCode | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<PendingCode>
    if ((value.kind === 'campus_code' || value.kind === 'referral_code') && typeof value.code === 'string') {
      return { kind: value.kind, code: value.code.slice(0, 32) }
    }
  } catch {
    /* ignore malformed values */
  }
  return null
}

export function clearPendingCode(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
