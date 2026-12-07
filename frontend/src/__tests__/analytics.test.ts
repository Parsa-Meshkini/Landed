import { afterEach, describe, expect, it, vi } from 'vitest'
import { beforeSend, initAnalytics, isTrackedPath } from '@/lib/analytics'

afterEach(() => {
  vi.unstubAllEnvs()
  document.head.querySelectorAll('script[data-landed-analytics]').forEach((s) => s.remove())
})

describe('isTrackedPath', () => {
  it.each(['/', '/pricing', '/pricing/', '/signup', '/login'])('counts the public page %s', (p) => {
    expect(isTrackedPath(p)).toBe(true)
  })

  it.each(['/dashboard', '/budget', '/settings/privacy', '/admin', '/onboarding', '/verify/secret-token', '/learn/guide/x'])(
    'never counts the private page %s',
    (p) => {
      expect(isTrackedPath(p)).toBe(false)
    },
  )
})

describe('beforeSend', () => {
  it('keeps only the path of a public page, dropping query and hash', () => {
    const out = beforeSend('event', { url: '/signup?code=CAMPUS-123#top', referrer: 'https://google.com/' })
    expect(out).toEqual({ url: '/signup', referrer: 'https://google.com/' })
  })

  it('drops events for signed-in pages and secret verify links', () => {
    expect(beforeSend('event', { url: '/dashboard' })).toBeUndefined()
    expect(beforeSend('event', { url: '/verify/abc123secret' })).toBeUndefined()
    expect(beforeSend('event', {})).toBeUndefined()
  })
})

describe('initAnalytics', () => {
  it('sends nothing and adds no script when no website id is configured', () => {
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
    initAnalytics()
    expect(document.querySelector('script[data-landed-analytics]')).toBeNull()
  })

  it('loads the first-party tracker once, honouring Do Not Track', () => {
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', 'site-123')
    initAnalytics()
    initAnalytics()
    const scripts = document.querySelectorAll<HTMLScriptElement>('script[data-landed-analytics]')
    expect(scripts).toHaveLength(1)
    expect(scripts[0].getAttribute('src')).toBe('/u/script.js')
    expect(scripts[0].dataset.websiteId).toBe('site-123')
    expect(scripts[0].dataset.doNotTrack).toBe('true')
    expect(scripts[0].dataset.hostUrl).toBe(`${window.location.origin}/u`)
  })
})
