import { useCallback, useState } from 'react'
import type { LatLng } from '@/lib/maps'

export type LocationError = 'denied' | 'unavailable' | 'timeout' | 'unsupported'
export type LocationStatus = 'idle' | 'locating' | 'ready' | 'error'

/** Browser geolocation, asked only when `request()` is called. Held in memory, never persisted or sent. */
export function useUserLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle')
  const [coords, setCoords] = useState<LatLng | null>(null)
  const [error, setError] = useState<LocationError | null>(null)

  const request = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('error')
      setError('unsupported')
      return
    }
    setStatus('locating')
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setStatus('ready')
      },
      (err) => {
        setError(err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable')
        setStatus('error')
      },
      { timeout: 10_000, maximumAge: 60_000, enableHighAccuracy: false },
    )
  }, [])

  const set = useCallback((c: LatLng) => {
    setCoords(c)
    setStatus('ready')
    setError(null)
  }, [])

  return { status, coords, error, request, set }
}
