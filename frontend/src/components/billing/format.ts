import { useTranslation } from 'react-i18next'

/** Locale-aware money (integer cents, CAD) and dates. */
export function useFormatters() {
  const { i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD' })
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long' })
  return {
    cad: (cents: number) => money.format(cents / 100),
    date: (iso: string) => date.format(new Date(iso)),
  }
}
