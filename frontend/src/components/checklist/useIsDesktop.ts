import { useEffect, useState } from 'react'

const QUERY = '(min-width: 1024px)'

/** True at lg and up (1024px), where the sidebar shell is shown. Defaults to desktop where matchMedia is unavailable (tests, SSR). */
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
