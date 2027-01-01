import { Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { cn } from '@/lib/utils'
import { Footer } from './Footer'
import { MobileNav } from './MobileNav'
import { OfflineBanner } from './OfflineBanner'
import { RouteFallback } from './RouteFallback'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

const STORAGE_KEY = 'landed:sidebar-collapsed'

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function AppShell() {
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useState(readInitialCollapsed)

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next))
      } catch {
        // Ignore storage errors in private browsing.
      }
      return next
    })
  }

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-secondary px-4 py-2 text-secondary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t('shell.skipToContent')}
      </a>
      <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />
      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-200',
          collapsed ? 'lg:ps-[4.5rem]' : 'lg:ps-60',
        )}
      >
        <Topbar />
        <OfflineBanner />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-8 md:px-8 md:pb-16 md:pt-10"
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
