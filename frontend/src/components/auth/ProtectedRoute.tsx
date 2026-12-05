import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'

interface ProtectedRouteProps {
  /** Onboarding itself must be reachable before onboarding is done. */
  allowIncomplete?: boolean
}

/** Layout route: renders child routes only for signed-in users who finished onboarding. */
export function ProtectedRoute({ allowIncomplete = false }: ProtectedRouteProps) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <div role="status" aria-busy="true" className="min-h-screen" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!allowIncomplete && !user.onboarding_done) return <Navigate to="/onboarding" replace />
  return <Outlet />
}
