import { useEffect, useState } from 'react'

const QUERY = '(min-width: 768px)'

/** True at md and up. Defaults to desktop where matchMedia is unavailable (tests, SSR). */
export function useIsDesktop(): boolean {
  const read = () => (typeof window.matchMedia === 'function' ? window.matchMedia(QUERY).matches : true)
  const [isDesktop, setIsDesktop] = useState(read)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia(QUERY)
    const onChange = () => setIsDesktop(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}
