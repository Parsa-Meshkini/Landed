import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'

interface AuthLayoutProps {
  children: ReactNode
  /** Hide the language picker (the wizard has its own language step). */
  hideLanguage?: boolean
}

/** Two columns on desktop (plain navy panel + form), one column on mobile. */
export function AuthLayout({ children, hideLanguage = false }: AuthLayoutProps) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      <aside className="bg-navy px-6 py-5 text-cream lg:flex lg:w-[40%] lg:flex-col lg:justify-between lg:p-12">
        <Link to="/" className="font-display text-2xl font-semibold tracking-tight">
          {t('app.name')}
        </Link>
        <p className="mt-0 hidden max-w-sm font-display text-3xl leading-tight lg:block">{t('auth.brand.line')}</p>
        <p className="hidden text-sm text-mist lg:block">{t('app.tagline')}</p>
      </aside>
      <main className="flex flex-1 flex-col px-6 py-8 lg:px-16 lg:py-12">
        {!hideLanguage && (
          <div className="mb-8 flex justify-end">
            <LanguageSwitcher />
          </div>
        )}
        <div className="w-full max-w-md lg:my-auto">{children}</div>
      </main>
    </div>
  )
}
