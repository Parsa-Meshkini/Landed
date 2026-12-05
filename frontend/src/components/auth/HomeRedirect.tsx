import { Navigate } from 'react-router'
import { RouteFallback } from '@/components/layout/RouteFallback'
import { useAuth } from '@/hooks/useAuth'

/** `/` is the app's front door, not a sales page: signed-in users land on their dashboard, everyone else signs in. */
export function HomeRedirect() {
  const { status, user } = useAuth()
  if (status === 'loading') return <RouteFallback />
  return <Navigate to={user ? (user.onboarding_done ? '/dashboard' : '/onboarding') : '/login'} replace />
}
