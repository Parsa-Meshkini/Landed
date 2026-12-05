import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MarketingFooter } from './MarketingFooter'
import { MarketingNavbar } from './MarketingNavbar'

/** Shared frame for the public pages: skip link, navbar, <main>, footer. */
export function MarketingLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-secondary focus:px-4 focus:py-3 focus:text-secondary-foreground"
      >
        {t('marketing.nav.skip')}
      </a>
      <MarketingNavbar />
      <main id="main" className="flex-1">
        {children}
      </main>
      <MarketingFooter />
    </div>
  )
}
