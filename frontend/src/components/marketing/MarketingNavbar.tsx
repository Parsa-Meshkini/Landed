import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { Button } from '@/components/ui/button'

const linkClass =
  'inline-flex h-11 items-center px-2 text-sm font-medium underline-offset-4 hover:underline'

export function MarketingNavbar() {
  const { t } = useTranslation()
  return (
    <header className="border-b bg-background">
      <nav
        aria-label={t('marketing.nav.label')}
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2 sm:px-6"
      >
        <Link to="/" className="inline-flex h-11 items-center font-display text-xl font-bold tracking-tight">
          {t('app.name')}
        </Link>
        <div className="ms-auto flex flex-wrap items-center gap-x-1 gap-y-1 sm:gap-x-3">
          <Link to="/pricing" className={linkClass}>
            {t('marketing.nav.pricing')}
          </Link>
          <LanguageSwitcher />
          <Link to="/login" className={linkClass}>
            {t('marketing.nav.logIn')}
          </Link>
          <Button asChild variant="secondary">
            <Link to="/signup">{t('marketing.nav.getStarted')}</Link>
          </Button>
        </div>
      </nav>
    </header>
  )
}
