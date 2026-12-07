import { lazy } from 'react'
import { Navigate } from 'react-router'
import { RouteFallback } from '@/components/layout/RouteFallback'
import { useAuth } from '@/hooks/useAuth'

const LandingPage = lazy(() => import('@/pages/marketing/LandingPage').then((m) => ({ default: m.LandingPage })))

/**
 * `/` is the public front page for visitors (and what search engines index); signed-in users skip it
 * and land on their dashboard, or finish onboarding first.
 */
export function HomeRedirect() {
  const { status, user } = useAuth()
  if (status === 'loading') return <RouteFallback />
  if (user) return <Navigate to={user.onboarding_done ? '/dashboard' : '/onboarding'} replace />
  return <LandingPage />
}
