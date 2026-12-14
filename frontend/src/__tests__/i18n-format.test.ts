import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/lib/i18n'
import { formatCadPrice, localizeNumber } from '@/lib/i18n-format'

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('localizeNumber (#67)', () => {
  it('uses each language’s own digits without adding separators', () => {
    expect(localizeNumber(2026, 'en')).toBe('2026')
    expect(localizeNumber(2026, 'fa')).toBe('۲۰۲۶')
    expect(localizeNumber(2.5, 'fa')).toBe('۲٫۵')
    expect(localizeNumber(3, 'hi')).toBe('3')
  })
})

describe('formatCadPrice (#66)', () => {
  it('drops .00 on whole amounts only', () => {
    expect(formatCadPrice(10_000, 'en')).toBe('CA$100')
    expect(formatCadPrice(599, 'en')).toBe('CA$5.99')
  })
})

describe('interpolation', () => {
  it('writes interpolated numbers in Persian digits in Farsi, Latin elsewhere', async () => {
    await i18n.changeLanguage('fa')
    expect(i18n.t('learnPage.quiz.questionOf', { current: 1, total: 3 })).toBe('سؤال ۱ از ۳')
    await i18n.changeLanguage('en')
    expect(i18n.t('learnPage.quiz.questionOf', { current: 1, total: 3 })).toBe('Question 1 of 3')
  })

  it('leaves string values alone', async () => {
    await i18n.changeLanguage('fa')
    expect(i18n.t('learnPage.quiz.questionOf', { current: '1', total: 'x3' })).toBe('سؤال 1 از x3')
  })

  it('formats {{x, cad}} as Canadian dollars in the active language', async () => {
    expect(i18n.t('marketing.pricing.plus.price', { price: 599 })).toBe('CA$5.99')
    await i18n.changeLanguage('fa')
    expect(i18n.t('marketing.pricing.plus.price', { price: 599 })).toContain('۵٫۹۹')
  })
})
