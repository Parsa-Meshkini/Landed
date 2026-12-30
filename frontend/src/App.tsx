import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from '@/components/auth/AuthProvider'
import { HomeRedirect } from '@/components/auth/HomeRedirect'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { RouteTitle } from '@/components/layout/RouteTitle'
import { RequireAdmin } from '@/components/auth/RequireAdmin'
import { AppShell } from '@/components/layout/AppShell'
import { RouteFallback } from '@/components/layout/RouteFallback'
import { ScrollToTop } from '@/components/layout/ScrollToTop'
import { DashboardPage } from '@/pages/app/DashboardPage'
import { ConfirmEmailPage } from '@/pages/auth/ConfirmEmailPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { OnboardingPage } from '@/pages/auth/OnboardingPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { SignupPage } from '@/pages/auth/SignupPage'

const ChecklistPage = lazy(() => import('@/pages/app/ChecklistPage').then((m) => ({ default: m.ChecklistPage })))
const LearnPage = lazy(() => import('@/pages/app/LearnPage').then((m) => ({ default: m.LearnPage })))
const LessonDetailPage = lazy(() => import('@/pages/app/LessonDetailPage').then((m) => ({ default: m.LessonDetailPage })))
const RichLessonPage = lazy(() => import('@/pages/app/RichLessonPage').then((m) => ({ default: m.RichLessonPage })))
const CreditPage = lazy(() => import('@/pages/app/CreditPage').then((m) => ({ default: m.CreditPage })))
const ReportsPage = lazy(() => import('@/pages/app/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const BudgetPage = lazy(() => import('@/pages/app/BudgetPage').then((m) => ({ default: m.BudgetPage })))
const PartnersPage = lazy(() => import('@/pages/app/PartnersPage').then((m) => ({ default: m.PartnersPage })))
const ReferralsPage = lazy(() => import('@/pages/app/ReferralsPage').then((m) => ({ default: m.ReferralsPage })))
const SettingsPage = lazy(() => import('@/pages/app/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const PrivacyCenterPage = lazy(() => import('@/pages/app/PrivacyCenterPage').then((m) => ({ default: m.PrivacyCenterPage })))
const AdminKpisPage = lazy(() => import('@/pages/app/AdminKpisPage').then((m) => ({ default: m.AdminKpisPage })))
const PricingPage = lazy(() => import('@/pages/marketing/PricingPage').then((m) => ({ default: m.PricingPage })))
const PublicVerifyPage = lazy(() =>
  import('@/pages/marketing/PublicVerifyPage').then((m) => ({ default: m.PublicVerifyPage })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    // networkMode 'always': try even when the browser says it's offline, so pages show the saved copy
    // or an error instead of loading forever, and nothing is silently sent later.
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false, networkMode: 'always', refetchOnReconnect: true },
    mutations: { networkMode: 'always' },
  },
})

/*
 * Route table. Only the senior developer edits this file; page owners edit their own page files.
 * Later stages add their routes inside the <AppShell> branch.
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <RouteTitle />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/confirm-email" element={<ConfirmEmailPage />} />
              <Route path="/verify/:token" element={<PublicVerifyPage />} />

              <Route element={<ProtectedRoute allowIncomplete />}>
                <Route path="/onboarding" element={<OnboardingPage />} />
              </Route>

              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/checklist" element={<ChecklistPage />} />
                  <Route path="/learn" element={<LearnPage />} />
                  <Route path="/learn/guide/:slug" element={<RichLessonPage />} />
                  <Route path="/learn/:slug" element={<LessonDetailPage />} />
                  <Route path="/credit" element={<CreditPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/budget" element={<BudgetPage />} />
                  <Route path="/partners" element={<PartnersPage />} />
                  <Route path="/referrals" element={<ReferralsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/settings/privacy" element={<PrivacyCenterPage />} />
                  <Route
                    path="/admin"
                    element={
                      <RequireAdmin>
                        <AdminKpisPage />
                      </RequireAdmin>
                    }
                  />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
