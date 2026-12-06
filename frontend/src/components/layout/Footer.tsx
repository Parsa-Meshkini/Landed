import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const CURRENT_YEAR = new Date().getFullYear()

export function Footer() {
  const { t } = useTranslation()

  return (
    <footer className="mt-auto border-t border-border/70 bg-card/60 px-4 pb-24 pt-6 text-xs text-muted-foreground md:px-8 lg:pb-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display text-sm font-semibold tracking-tight text-foreground">
            Landed<span className="text-primary">.</span>
          </span>
          <span aria-hidden className="text-border">
            |
          </span>
          <span>{t('app.tagline')}</span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5">
          <Link to="/checklist" className="inline-flex min-h-11 items-center transition-colors hover:text-foreground">
            {t('nav.checklist')}
          </Link>
          <Link to="/learn" className="inline-flex min-h-11 items-center transition-colors hover:text-foreground">
            {t('nav.learn')}
          </Link>
          <Link to="/settings/privacy" className="inline-flex min-h-11 items-center transition-colors hover:text-foreground">
            {t('shell.nav.privacy')}
          </Link>
          <Link to="/settings" className="inline-flex min-h-11 items-center transition-colors hover:text-foreground">
            {t('nav.settings')}
          </Link>
          <span className="text-muted-foreground/80">© {CURRENT_YEAR} Landed</span>
        </nav>
      </div>
    </footer>
  )
}
