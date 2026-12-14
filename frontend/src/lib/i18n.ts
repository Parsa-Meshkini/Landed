import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { createFormatter } from './i18n-format'

export const SUPPORTED_LOCALES = ['en', 'fa', 'fr', 'zh', 'hi', 'es'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]

type Messages = { [key: string]: string | Messages }

/**
 * Every `locales/<lang>/<feature>.json` file is merged into that language's bundle.
 * Each feature owns its own file and top-level keys (core, marketing, auth, shell, ...),
 * so parallel work never edits the same JSON file. `t('marketing.hero.title')` is unchanged.
 */
const files = import.meta.glob<Messages>('../locales/*/*.json', { eager: true, import: 'default' })

export const bundles = Object.fromEntries(
  SUPPORTED_LOCALES.map((locale) => {
    const merged: Messages = {}
    for (const [path, messages] of Object.entries(files)) {
      if (path.split('/').at(-2) === locale) Object.assign(merged, messages)
    }
    return [locale, merged]
  }),
) as Record<Locale, Messages>

/** Languages written right-to-left. Only Farsi ships today. */
const RTL_LOCALES: readonly string[] = ['fa']

/** Native names, so a newcomer can find their language without reading English. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  fa: 'فارسی',
  fr: 'Français',
  zh: '简体中文',
  hi: 'हिन्दी',
  es: 'Español',
}

export function isRtl(locale: string): boolean {
  return RTL_LOCALES.includes(locale.split('-')[0])
}

/** Keeps <html lang> and <html dir> in step with the active language. */
export function syncDocumentDirection(locale: string) {
  const root = document.documentElement
  root.lang = locale
  root.dir = isRtl(locale) ? 'rtl' : 'ltr'
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .use(createFormatter())
  .init({
    resources: Object.fromEntries(
      SUPPORTED_LOCALES.map((locale) => [locale, { translation: bundles[locale] }]),
    ),
    supportedLngs: SUPPORTED_LOCALES,
    nonExplicitSupportedLngs: true,
    fallbackLng: 'en',
    interpolation: { escapeValue: false, alwaysFormat: true },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'landed.locale',
      caches: ['localStorage'],
    },
  })

/**
 * `{{price, cad}}` in a translation: integer cents as Canadian dollars in the active language
 * (CA$5.99, 5,99 $CA, ۵٫۹۹ $CA), without ".00" on whole amounts. Keeps every price on a page
 * written the same way as the amounts the app formats itself.
 */
export function formatCadPrice(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}

i18n.services.formatter?.add('cad', (value: number, lng) => formatCadPrice(value, lng ?? 'en'))

i18n.on('languageChanged', syncDocumentDirection)
syncDocumentDirection(i18n.resolvedLanguage ?? 'en')

export default i18n
