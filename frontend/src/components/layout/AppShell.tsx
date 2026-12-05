import { useTranslation } from 'react-i18next'
import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { RouteFallback } from './RouteFallback'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppShell() {
  const { t } = useTranslation()
  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-secondary px-4 py-2 text-secondary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t('shell.skipToContent')}
      </a>
      <Sidebar />
      <div className="md:ps-60">
        <Topbar />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-4xl px-4 pb-28 pt-8 md:px-8 md:pb-16 md:pt-12">
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
