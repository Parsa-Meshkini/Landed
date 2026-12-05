import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Wordmark } from '@/components/brand/Wordmark'

const linkClass = 'inline-flex h-11 items-center text-sm text-accent underline-offset-4 hover:underline'

export function MarketingFooter() {
  const { t } = useTranslation()
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <Wordmark />
          <p className="mt-2 text-sm text-muted-foreground">{t('marketing.footer.privacy')}</p>
          <p className="mt-4 text-sm text-muted-foreground">{t('marketing.footer.rights')}</p>
        </div>
        <ul className="flex flex-wrap gap-x-6">
          <li>
            <Link to="/pricing" className={linkClass}>
              {t('marketing.footer.pricing')}
            </Link>
          </li>
          <li>
            <Link to="/login" className={linkClass}>
              {t('marketing.footer.logIn')}
            </Link>
          </li>
          <li>
            <Link to="/signup" className={linkClass}>
              {t('marketing.footer.signUp')}
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  )
}
