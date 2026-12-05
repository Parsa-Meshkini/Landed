import { ChevronDown, Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LOCALE_NAMES, SUPPORTED_LOCALES, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface LanguageSwitcherProps {
  className?: string
}

/** Native <select>: keyboard and screen-reader friendly, and it flips cleanly in RTL. */
export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const { t, i18n } = useTranslation()
  const current = (i18n.resolvedLanguage ?? 'en') as Locale

  return (
    <label className={cn('relative inline-flex items-center', className)}>
      <span className="sr-only">{t('common.language')}</span>
      <Globe aria-hidden className="pointer-events-none absolute start-3 size-4 text-muted-foreground" />
      <select
        value={current}
        onChange={(event) => void i18n.changeLanguage(event.target.value)}
        className="h-11 appearance-none rounded-md border border-input bg-card ps-9 pe-9 text-sm"
      >
        {SUPPORTED_LOCALES.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {LOCALE_NAMES[locale]}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute end-3 size-4 text-muted-foreground" />
    </label>
  )
}
