import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import i18n, { bundles, isRtl, SUPPORTED_LOCALES } from '@/lib/i18n'

const en = bundles.en

function flatKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? flatKeys(value as Record<string, unknown>, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  )
}

function flatEntries(obj: Record<string, unknown>, prefix = ''): Array<[string, string]> {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? flatEntries(value as Record<string, unknown>, `${prefix}${key}.`)
      : [[`${prefix}${key}`, String(value)] as [string, string]],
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
    expect(flatEntries(bundles[locale]).filter(([, value]) => value.trim() === '')).toEqual([])
  })

  it('content.json uses flat dotted keys that resolve through t()', () => {
    expect(i18n.t('checklist.apply-for-sin.title')).toBe('Get your SIN at Service Canada')
    expect(i18n.t('lesson.credit-scores-101.quiz.q1.opt.b')).toBe('300–900')
    expect(i18n.t('lessons.module.1.title')).toBe('Canadian Credit Scores')
  })

  it('keeps transit/housing copy region-neutral for non-GTA cities (#41)', () => {
    expect(i18n.t('checklist.research-transit-housing.title')).toBe('Research local transit and housing')
    expect(i18n.t('checklist.research-transit-housing.desc')).toMatch(/Waterloo/)
    expect(i18n.t('checklist.research-transit-housing.title')).not.toMatch(/GTA/)
    expect(i18n.t('lessons.module.4.title')).toBe('Renting in Canada (Ontario)')
    expect(i18n.t('lessons.module.4.title')).not.toMatch(/GTA/)
  })

  it('serves translated backend content in every non-English language', async () => {
    await act(() => i18n.changeLanguage('fr'))
    expect(i18n.t('checklist.apply-for-sin.title')).toBe('Obtenez votre NAS (SIN) à Service Canada')
    const keys = ['checklist.apply-for-sin.title', 'lesson.credit-utilization.title', 'lessons.module.1.title']
    for (const lng of ['fa', 'zh', 'hi', 'es']) {
      await act(() => i18n.changeLanguage(lng))
      for (const key of keys) {
        const value = i18n.t(key)
        expect(value).not.toBe(key)
        expect(value).not.toBe(i18n.t(key, { lng: 'en' }))
      }
    }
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
