import { useTranslation } from 'react-i18next'
import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { Footer } from './Footer'
import { MobileNav } from './MobileNav'
import { RouteFallback } from './RouteFallback'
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
      <div className="flex min-h-dvh flex-col md:ps-60">
        <Topbar />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-4xl flex-1 px-4 pb-12 pt-8 md:px-8 md:pb-16 md:pt-10"
        >
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
        <Footer />
      </div>
      <MobileNav />
    </div>
  )
}
