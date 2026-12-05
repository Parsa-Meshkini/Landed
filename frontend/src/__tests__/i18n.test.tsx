import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import i18n, { isRtl, SUPPORTED_LOCALES } from '@/lib/i18n'
import en from '@/locales/en.json'
import es from '@/locales/es.json'
import fa from '@/locales/fa.json'
import fr from '@/locales/fr.json'
import hi from '@/locales/hi.json'
import zh from '@/locales/zh.json'

const bundles = { en, fa, fr, zh, hi, es }

function flatKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? flatKeys(value as Record<string, unknown>, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  )
}

afterEach(async () => {
  await act(() => i18n.changeLanguage('en'))
})

describe('locales', () => {
  it('ships all six languages', () => {
    expect([...SUPPORTED_LOCALES].sort()).toEqual(['en', 'es', 'fa', 'fr', 'hi', 'zh'])
  })

  it.each(SUPPORTED_LOCALES)('%s has exactly the same keys as English', (locale) => {
    expect(flatKeys(bundles[locale]).sort()).toEqual(flatKeys(en).sort())
  })

  it.each(SUPPORTED_LOCALES)('%s has no empty strings', (locale) => {
    const empty = flatKeys(bundles[locale]).filter((key) => {
      const value = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], bundles[locale])
      return typeof value !== 'string' || value.trim() === ''
    })
    expect(empty).toEqual([])
  })
})

describe('direction', () => {
  it('only Farsi is right-to-left', () => {
    expect(SUPPORTED_LOCALES.filter(isRtl)).toEqual(['fa'])
  })

  it('switching to Farsi flips <html> to rtl and back to ltr', async () => {
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('fa')

    await act(() => i18n.changeLanguage('fr'))
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.lang).toBe('fr')
  })
})

describe('LanguageSwitcher', () => {
  it('lists every language by its native name', () => {
    render(<LanguageSwitcher />)
    const names = screen.getAllByRole('option').map((option) => option.textContent)
    expect(names).toEqual(['English', 'فارسی', 'Français', '简体中文', 'हिन्दी', 'Español'])
  })

  it('changes language and direction when a language is picked', async () => {
    render(<LanguageSwitcher />)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'fa')
    expect(i18n.resolvedLanguage).toBe('fa')
    expect(document.documentElement.dir).toBe('rtl')
  })
})
