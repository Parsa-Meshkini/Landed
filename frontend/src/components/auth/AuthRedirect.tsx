import { Navigate, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'

/** Signed-in visitors never see /login or /signup. Renders a redirect, or null to show the page. */
export function AuthRedirect({ allowFrom = false }: { allowFrom?: boolean }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return null
  const from = (location.state as { from?: string } | null)?.from
  if (!user.onboarding_done) return <Navigate to="/onboarding" replace />
  return <Navigate to={allowFrom && from ? from : '/dashboard'} replace />
}
