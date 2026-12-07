/*
 * Visitor analytics (self-hosted Umami). Counts anonymous visits to the public pages only.
 *
 * - No cookies, no user id: Umami keeps a daily hash of IP + browser, nothing that identifies a person.
 * - Nothing inside the signed-in app is sent. That keeps the Privacy Center promise ("Product analytics:
 *   off unless you turn it on") true and keeps secret links like /verify/<token> out of the stats.
 * - Off unless VITE_UMAMI_WEBSITE_ID is set at build time, so dev, tests and forks send nothing.
 * - The script and the collection endpoint are proxied through our own origin (/u), see deploy/Caddyfile.prod.
 */

/** Pages a first-time visitor can reach without signing in. */
const PUBLIC_PATHS = new Set(['/', '/pricing', '/signup', '/login'])

const BEFORE_SEND = '__landedAnalyticsBeforeSend'

export function isTrackedPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname)
}

interface UmamiPayload {
  url?: string
  referrer?: string
  [key: string]: unknown
}

/**
 * Umami hook: return the payload to send it, or nothing to drop the event. Strips query and hash from the url.
 * On in-app navigation Umami sets the referrer to the previous page, so a same-site referrer gets the same
 * treatment: kept as a bare public path, otherwise blanked (e.g. /verify/<token> must never leak this way).
 * Referrers from other sites (Google, social) pass through untouched.
 */
export function beforeSend(_type: string, payload: UmamiPayload): UmamiPayload | undefined {
  if (!payload.url) return undefined
  const url = new URL(payload.url, window.location.origin)
  if (!isTrackedPath(url.pathname)) return undefined
  const out: UmamiPayload = { ...payload, url: url.pathname }
  if (typeof payload.referrer === 'string' && payload.referrer) {
    const ref = new URL(payload.referrer, window.location.origin)
    if (ref.origin === window.location.origin) out.referrer = isTrackedPath(ref.pathname) ? ref.pathname : ''
  }
  return out
}

export function initAnalytics(): void {
  const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID as string | undefined
  if (!websiteId || document.querySelector('script[data-landed-analytics]')) return

  ;(window as unknown as Record<string, unknown>)[BEFORE_SEND] = beforeSend

  const script = document.createElement('script')
  script.defer = true
  script.src = '/u/script.js'
  script.dataset.landedAnalytics = 'true'
  script.dataset.websiteId = websiteId
  script.dataset.hostUrl = `${window.location.origin}/u`
  script.dataset.doNotTrack = 'true'
  script.dataset.beforeSend = BEFORE_SEND
  document.head.appendChild(script)
}
