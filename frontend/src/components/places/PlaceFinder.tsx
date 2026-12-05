import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useUserLocation } from '@/hooks/useUserLocation'
import {
  buildDirectionsUrl,
  buildSearchUrl,
  formatKm,
  geocodeAddress,
  hasMapsKey,
  renderMap,
  searchNearby,
  type LatLng,
  type PlaceResult,
} from '@/lib/maps'

const btn =
  'inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const primaryBtn = `${btn} bg-primary text-primary-foreground`
const linkCls = 'inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4'

const NO_RESULTS: PlaceResult[] = []
type Outcome = { key: string; results: PlaceResult[] | null }

export function PlaceFinder({ query, label }: { query: string; label: string }) {
  const { t } = useTranslation()
  const keyed = hasMapsKey()
  const loc = useUserLocation()
  const [postal, setPostal] = useState('')
  const [geoError, setGeoError] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [attempt, setAttempt] = useState(0)
  const mapRef = useRef<HTMLDivElement>(null)
  const coords = loc.coords
  const reqKey = coords ? `${query}|${coords.lat}|${coords.lng}|${attempt}` : ''
  const current = outcome && outcome.key === reqKey ? outcome : null
  const phase = !keyed || !coords ? 'idle' : !current ? 'loading' : current.results ? 'done' : 'error'
  const results = current?.results ?? NO_RESULTS

  useEffect(() => {
    if (!keyed || !coords) return
    let cancelled = false
    searchNearby(query, coords)
      .then((r) => !cancelled && setOutcome({ key: reqKey, results: r }))
      .catch(() => !cancelled && setOutcome({ key: reqKey, results: null }))
    return () => {
      cancelled = true
    }
  }, [keyed, coords, query, reqKey])

  useEffect(() => {
    if (phase !== 'done' || !coords || !mapRef.current) return
    const color = getComputedStyle(document.documentElement).getPropertyValue('--color-rust').trim() || '#b7472a'
    renderMap(mapRef.current, coords, results, color).catch(() => {})
  }, [phase, coords, results])

  async function onSearch(e: FormEvent) {
    e.preventDefault()
    const text = postal.trim()
    if (!text) return
    setGeoError(false)
    if (!keyed) {
      window.open(buildSearchUrl(query, text), '_blank', 'noopener,noreferrer')
      return
    }
    try {
      const c: LatLng | null = await geocodeAddress(text)
      if (c) loc.set(c)
      else setGeoError(true)
    } catch {
      setGeoError(true)
    }
  }

  const locErr = loc.error
    ? t(
        {
          denied: 'places.locDenied',
          unavailable: 'places.locUnavailable',
          timeout: 'places.locTimeout',
          unsupported: 'places.locUnsupported',
        }[loc.error],
      )
    : null

  return (
    <section aria-label={label} className="rounded-lg border bg-card p-4">
      <h4 className="font-display text-sm font-semibold">{label}</h4>
      <p className="mt-1 text-xs text-muted-foreground">{t('places.privacy')}</p>

      {keyed ? (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <button type="button" className={primaryBtn} onClick={loc.request} disabled={loc.status === 'locating'}>
            {loc.status === 'locating' ? t('places.locating') : t('places.useMyLocation')}
          </button>
          <form onSubmit={onSearch} className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-xs font-medium">
              {t('places.postalLabel')}
              <input
                value={postal}
                onChange={(e) => setPostal(e.target.value)}
                placeholder={t('places.postalPlaceholder')}
                className="mt-1 min-h-11 rounded-md border bg-background px-3 text-sm"
              />
            </label>
            <button type="submit" className={`${btn} border bg-card`}>
              {t('places.search')}
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-muted-foreground">{t('places.noKeyNote')}</p>
          <a href={buildSearchUrl(query)} target="_blank" rel="noopener noreferrer" className={`${primaryBtn} mt-2`}>
            {t('places.openInMaps')}
          </a>
        </div>
      )}

      <div role="alert" className="mt-2 text-sm text-destructive">
        {locErr}
        {geoError ? t('places.geocodeFail') : null}
      </div>

      {keyed && coords ? (
        <>
          <div
            ref={mapRef}
            role="img"
            aria-label={t('places.mapLabel')}
            className="mt-3 h-70 w-full rounded-md bg-muted md:h-100"
          />
          <div className="mt-3" aria-live="polite">
            {phase === 'loading' ? (
              <div aria-busy="true" className="space-y-2">
                <span className="sr-only">{t('places.loading')}</span>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
                ))}
              </div>
            ) : null}
            {phase === 'error' ? (
              <div>
                <p className="text-sm text-destructive">{t('places.error')}</p>
                <div className="flex flex-wrap gap-4">
                  <button type="button" className={`${btn} border bg-card`} onClick={() => setAttempt((n) => n + 1)}>
                    {t('places.retry')}
                  </button>
                  <a href={buildSearchUrl(query)} target="_blank" rel="noopener noreferrer" className={linkCls}>
                    {t('places.openInMaps')}
                  </a>
                </div>
              </div>
            ) : null}
            {phase === 'done' && results.length === 0 ? <p className="text-sm">{t('places.empty')}</p> : null}
            {phase === 'done' && results.length > 0 ? (
              <>
                <p className="text-sm font-medium">{t('places.found', { count: results.length })}</p>
                <ul aria-label={t('places.resultsList')} className="mt-2 divide-y">
                  {results.map((r) => (
                    <li key={r.id} className="py-3">
                      <p className="text-sm font-semibold">{r.name}</p>
                      <p className="text-sm text-muted-foreground">{r.address}</p>
                      <p className="tabular text-sm">
                        {t('places.away', { km: formatKm(r.distanceKm) })}
                        {r.openNow !== null ? (
                          <span
                            className={`ms-2 rounded-sm border px-1.5 py-0.5 text-xs font-medium ${r.openNow ? 'border-success text-success' : 'text-muted-foreground'}`}
                          >
                            {r.openNow ? t('places.openNow') : t('places.closedNow')}
                          </span>
                        ) : null}
                      </p>
                      <div className="flex flex-wrap gap-x-5">
                        <a
                          href={buildDirectionsUrl({ lat: r.lat, lng: r.lng })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={linkCls}
                        >
                          {t('places.directions')}
                        </a>
                        {r.phone ? (
                          <a href={`tel:${r.phone.replace(/[^+\d]/g, '')}`} className={linkCls} dir="ltr">
                            {t('places.call', { phone: r.phone })}
                          </a>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  )
}
