/**
 * Minimal Google Maps loader and helpers. No dependency: the Maps JS API is
 * lazy-loaded with a script tag only when a PlaceFinder asks for it.
 * Coordinates stay in browser memory; nothing here talks to Landed's backend.
 */

export interface LatLng {
  lat: number
  lng: number
}

export interface PlaceResult {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  distanceKm: number
  openNow: boolean | null
  phone: string | null
  mapsUrl: string | null
}

/** The only slice of the `google.maps` namespace we use. */
interface GLatLngLiteralFn {
  lat(): number
  lng(): number
}
interface GPlace {
  id?: string
  displayName?: string | null
  formattedAddress?: string | null
  location?: GLatLngLiteralFn | null
  googleMapsURI?: string | null
  nationalPhoneNumber?: string | null
  isOpen?: () => Promise<boolean | undefined>
}
export interface GoogleMapsLib {
  maps: {
    importLibrary(name: 'maps'): Promise<{
      Map: new (el: HTMLElement, opts: Record<string, unknown>) => GMap
    }>
    importLibrary(name: 'places'): Promise<{
      Place: {
        searchByText(req: Record<string, unknown>): Promise<{ places: GPlace[] }>
      }
    }>
    SymbolPath: { CIRCLE: number }
    Marker: new (opts: Record<string, unknown>) => unknown
    LatLngBounds: new () => { extend(p: LatLng): void }
  }
}
export interface GMap {
  fitBounds(b: unknown, padding?: number): void
  setCenter(p: LatLng): void
  setZoom(z: number): void
}

declare global {
  interface Window {
    google?: GoogleMapsLib
  }
}

export const SEARCH_RADIUS_M = 25_000
export const MAX_RESULTS = 5

export function getMapsKey(): string {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  return typeof key === 'string' ? key.trim() : ''
}

export const hasMapsKey = (): boolean => getMapsKey() !== ''

/** Keyless URL: the Maps app uses the device location when no point is given. */
export function buildSearchUrl(query: string, near?: string): string {
  const q = near ? `${query} near ${near}` : query
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

export function buildDirectionsUrl(dest: LatLng | string): string {
  const d = typeof dest === 'string' ? dest : `${dest.lat},${dest.lng}`
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d)}`
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

export function sortByDistance<T extends { distanceKm: number }>(items: T[]): T[] {
  return [...items].sort((x, y) => x.distanceKm - y.distanceKm)
}

export function formatKm(km: number): string {
  return km < 10 ? km.toFixed(1) : String(Math.round(km))
}

let loading: Promise<GoogleMapsLib> | null = null

export function loadGoogleMaps(): Promise<GoogleMapsLib> {
  const key = getMapsKey()
  if (!key) return Promise.reject(new Error('NO_KEY'))
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google)
  if (loading) return loading
  loading = new Promise<GoogleMapsLib>((resolve, reject) => {
    const cbName = `__landedMapsInit_${Date.now()}`
    const w = window as unknown as Record<string, unknown>
    const cleanup = () => {
      delete w[cbName]
    }
    w[cbName] = () => {
      cleanup()
      if (window.google?.maps?.importLibrary) resolve(window.google)
      else reject(new Error('MAPS_LOAD'))
    }
    const s = document.createElement('script')
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&v=weekly&callback=${cbName}`
    s.async = true
    s.onerror = () => {
      cleanup()
      reject(new Error('MAPS_LOAD'))
    }
    document.head.appendChild(s)
  }).catch((e: unknown) => {
    loading = null
    throw e
  })
  return loading
}

export async function searchNearby(query: string, center: LatLng): Promise<PlaceResult[]> {
  const g = await loadGoogleMaps()
  const { Place } = await g.maps.importLibrary('places')
  const { places } = await Place.searchByText({
    textQuery: query,
    locationBias: { center, radius: SEARCH_RADIUS_M },
    fields: ['displayName', 'formattedAddress', 'location', 'regularOpeningHours', 'googleMapsURI', 'nationalPhoneNumber'],
    maxResultCount: MAX_RESULTS,
  })
  const out: PlaceResult[] = []
  for (const [i, p] of places.entries()) {
    if (!p.location) continue
    const pos = { lat: p.location.lat(), lng: p.location.lng() }
    let openNow: boolean | null = null
    try {
      openNow = (await p.isOpen?.()) ?? null
    } catch {
      openNow = null
    }
    out.push({
      id: p.id ?? `${i}-${pos.lat}-${pos.lng}`,
      name: p.displayName ?? query,
      address: p.formattedAddress ?? '',
      ...pos,
      distanceKm: haversineKm(center, pos),
      openNow,
      phone: p.nationalPhoneNumber ?? null,
      mapsUrl: p.googleMapsURI ?? null,
    })
  }
  return sortByDistance(out).filter((r) => r.distanceKm * 1000 <= SEARCH_RADIUS_M)
}

export async function geocodeAddress(text: string): Promise<LatLng | null> {
  const g = await loadGoogleMaps()
  const { Place } = await g.maps.importLibrary('places')
  const trimmed = text.trim()
  // Normalize space-free Canadian postal codes (e.g. "M3J1P3" -> "M3J 1P3").
  const caPostal = /^([A-Za-z]\d[A-Za-z])\s?(\d[A-Za-z]\d)$/.exec(trimmed)
  const base = caPostal ? `${caPostal[1].toUpperCase()} ${caPostal[2].toUpperCase()}` : trimmed
  const hasCountry = /\b(canada|ca|ontario|on|quebec|qc|british columbia|bc|alberta|ab|manitoba|mb|saskatchewan|sk|nova scotia|ns|new brunswick|nb|newfoundland|nl|pei|prince edward island|yukon|yt|nunavut|nu|northwest territories|nt)\b/i.test(base)
  const textQuery = caPostal || !hasCountry ? `${base}, Canada` : base
  const { places } = await Place.searchByText({
    textQuery,
    fields: ['location', 'displayName'],
    maxResultCount: 1,
    region: 'ca',
  })
  const loc = places[0]?.location
  return loc ? { lat: loc.lat(), lng: loc.lng() } : null
}

export async function renderMap(el: HTMLElement, center: LatLng, results: PlaceResult[], color: string): Promise<void> {
  const g = await loadGoogleMaps()
  const { Map } = await g.maps.importLibrary('maps')
  const map = new Map(el, { center, zoom: 12, disableDefaultUI: true, zoomControl: true, clickableIcons: false })
  const bounds = new g.maps.LatLngBounds()
  bounds.extend(center)
  const dot = (fill: string) => ({ path: g.maps.SymbolPath.CIRCLE, scale: 8, fillColor: fill, fillOpacity: 1, strokeColor: '#fbfaf6', strokeWeight: 2 })
  new g.maps.Marker({ map, position: center, icon: dot('#4a5568'), title: 'You' })
  for (const r of results) {
    new g.maps.Marker({ map, position: { lat: r.lat, lng: r.lng }, icon: dot(color), title: r.name })
    bounds.extend({ lat: r.lat, lng: r.lng })
  }
  if (results.length) map.fitBounds(bounds, 40)
}
