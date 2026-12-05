import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from '@/locales/en.json'
import es from '@/locales/es.json'
import fa from '@/locales/fa.json'
import fr from '@/locales/fr.json'
import hi from '@/locales/hi.json'
import zh from '@/locales/zh.json'

export const SUPPORTED_LOCALES = ['en', 'fa', 'fr', 'zh', 'hi', 'es'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]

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
  .init({
    resources: {
      en: { translation: en },
      fa: { translation: fa },
      fr: { translation: fr },
      zh: { translation: zh },
      hi: { translation: hi },
      es: { translation: es },
    },
    supportedLngs: SUPPORTED_LOCALES,
    nonExplicitSupportedLngs: true,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'landed.locale',
      caches: ['localStorage'],
    },
  })

i18n.on('languageChanged', syncDocumentDirection)
syncDocumentDirection(i18n.resolvedLanguage ?? 'en')

export default i18n
