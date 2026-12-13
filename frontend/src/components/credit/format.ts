import type { TFunction } from 'i18next'
import { ApiError } from '@/lib/api-client'
import { SECURED_STEPS } from './constants'

export function formatCents(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD' }).format(cents / 100)
}

export function formatNumber(n: number, locale: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale, options).format(n)
}

/** `2026-09` as a localized "September 2026". The backend works in UTC, so does this. */
export function formatMonth(period: string, locale: string, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(locale, { month: style, year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${period}-01T00:00:00Z`),
  )
}

/** The current `YYYY-MM` in UTC, matching what the API treats as "this month". */
export function currentPeriod(now = new Date()): string {
  return now.toISOString().slice(0, 7)
}

export function formatRange(range: [number, number] | null | undefined, locale: string): string | null {
  if (!range) return null
  return `${formatNumber(range[0], locale)}–${formatNumber(range[1], locale)}`
}

/** A friendly message for an API error code; falls back to a generic one. */
export function errorMessage(t: TFunction, error: unknown): string {
  const code = error instanceof ApiError ? error.code : ''
  const generic = t('creditPage.errors.generic')
  return code
    ? t(`creditPage.errors.${code}`, {
        defaultValue: generic,
        min: SECURED_STEPS[0],
        max: SECURED_STEPS.at(-1),
      })
    : generic
}
