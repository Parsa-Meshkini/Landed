import { useTranslation } from 'react-i18next'

/** Locale-aware percent formatting (value is 0..100). */
export function useFormatters() {
  const { i18n } = useTranslation()
  const fmt = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 0 })
  return { percent: (value: number) => fmt.format(value / 100) }
}
