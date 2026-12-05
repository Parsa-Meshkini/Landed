import type { LandlordReportOut } from '@/types/models'

/** The share link is always built from our own origin; the API's `verify_url` host is not trusted. */
export function shareUrl(report: Pick<LandlordReportOut, 'verify_token'>) {
  return `${window.location.origin}/verify/${report.verify_token}`
}
