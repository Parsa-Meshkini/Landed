import type { TFunction } from 'i18next'
import { ApiError } from '@/lib/api-client'

/** The wait the API sent in `Retry-After`, in the visitor's language. */
export function rateLimitMessage(t: TFunction, error: ApiError): string {
  if (error.retryAfter != null && error.retryAfter > 0) {
    return t('auth.rateLimited', { seconds: error.retryAfter })
  }
  return t('auth.rateLimitedSoon')
}
