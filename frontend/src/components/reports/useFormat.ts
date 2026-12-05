import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/** Locale-aware date and percent formatters for report figures. */
export function useFormat() {
  const { i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  return useMemo(() => {
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
    const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
    const number = new Intl.NumberFormat(locale)
    return {
      date: (iso: string) => date.format(new Date(iso)),
      percent: (ratio: number) => percent.format(ratio),
      number: (n: number) => number.format(n),
    }
  }, [locale])
}
