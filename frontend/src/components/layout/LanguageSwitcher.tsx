import { ChevronDown, Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LOCALE_NAMES, SUPPORTED_LOCALES, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface LanguageSwitcherProps {
  className?: string
  /** Quieter, slimmer trigger for utility placement in the app header. */
  compact?: boolean
}

/** Native <select>: keyboard and screen-reader friendly, and it flips cleanly in RTL. */
export function LanguageSwitcher({ className, compact = false }: LanguageSwitcherProps) {
  const { t, i18n } = useTranslation()
  const current = (i18n.resolvedLanguage ?? 'en') as Locale

  return (
    <label className={cn('relative inline-flex items-center', className)}>
      <span className="sr-only">{t('common.language')}</span>
      <Globe
        aria-hidden
        className={cn(
          'pointer-events-none absolute text-muted-foreground',
          compact ? 'start-2 size-3.5 max-sm:start-3.5 max-sm:size-4' : 'start-3 size-4',
        )}
      />
      <select
        value={current}
        onChange={(event) => void i18n.changeLanguage(event.target.value)}
        className={cn(
          'appearance-none rounded-md transition-colors',
          compact
            ? // Phones: a 44px globe button (the native picker still lists every language). Touch: 16px text so iOS Safari does not zoom in on tap.
              'h-8 border border-transparent bg-transparent pe-6 ps-7 text-xs text-muted-foreground hover:bg-muted/60 hover:text-foreground pointer-coarse:h-11 pointer-coarse:text-base max-sm:h-11 max-sm:w-11 max-sm:px-0 max-sm:text-base max-sm:text-transparent [&>option]:text-foreground'
            : 'h-11 border border-input bg-card pe-9 ps-9 text-sm pointer-coarse:text-base',
        )}
      >
        {SUPPORTED_LOCALES.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {LOCALE_NAMES[locale]}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className={cn(
          'pointer-events-none absolute text-muted-foreground',
          compact ? 'end-1.5 size-3.5 max-sm:hidden' : 'end-3 size-4',
        )}
      />
    </label>
  )
}
