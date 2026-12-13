import type { FormatterModule } from 'i18next'

type FormatFn = (value: unknown, lng: string, options: Record<string, unknown>) => string

/**
 * Writes a number in the language's own digits (۲ in Farsi, 2 in English) and decimal mark,
 * without adding thousands separators, so a year like 2026 stays "2026".
 */
export function localizeNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 }).format(value)
}

/**
 * Integer cents as Canadian dollars in the active language (CA$5.99, 5,99 $CA, ۵٫۹۹ $CA),
 * without ".00" on whole amounts.
 */
export function formatCadPrice(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}

/**
 * Formats values interpolated into translations. A bare `{{count}}` that holds a number is
 * written in the active language's digits, so generated numbers match the lesson text around
 * them (#67); `{{price, cad}}` formats cents as Canadian dollars (#66). Strings pass through.
 */
export function createFormatter(): FormatterModule {
  const formats: Record<string, FormatFn> = {
    cad: (value, lng) => formatCadPrice(Number(value), lng),
  }
  return {
    type: 'formatter',
    init() {},
    add(name, fn) {
      formats[name] = fn
    },
    addCached(name, fn) {
      formats[name] = (value, lng, options) => fn(lng, options)(value)
    },
    format(value, format, lng) {
      const locale = lng ?? 'en'
      if (value == null) return value
      if (!format) return typeof value === 'number' ? localizeNumber(value, locale) : value
      const fn = formats[format.trim()]
      return fn ? fn(value, locale, {}) : value
    },
  }
}
