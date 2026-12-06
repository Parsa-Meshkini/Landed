import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Starts each page at the top when the user navigates forward (links, redirects). Back and forward
 * keep the browser's own scroll restoration, and in-page `#hash` links are left to the browser.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType === 'POP' || hash) return
    window.scrollTo(0, 0)
  }, [pathname, hash, navigationType])

  return null
}
