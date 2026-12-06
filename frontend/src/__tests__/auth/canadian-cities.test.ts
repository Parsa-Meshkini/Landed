import { describe, expect, it } from 'vitest'
import { CANADIAN_CITIES, fold, suggestCities } from '@/lib/canadian-cities'

describe('suggestCities', () => {
  it('matches without accents and ranks prefix matches first', () => {
    expect(fold('Montréal')).toBe('montreal')
    expect(suggestCities('montreal')[0]?.name).toBe('Montréal')
    expect(suggestCities('lev')[0]?.name).toBe('Lévis')
    const names = suggestCities('ham').map((c) => c.name)
    expect(names[0]).toBe('Hamilton')
  })

  it('matches the start of any word, then anywhere', () => {
    expect(suggestCities('catharines').map((c) => c.name)).toContain('St. Catharines')
    expect(suggestCities('hill').map((c) => c.name)).toContain('Richmond Hill')
  })

  it('returns the largest cities for an empty query and respects the limit', () => {
    expect(suggestCities('').map((c) => c.name)).toEqual(CANADIAN_CITIES.slice(0, 8).map((c) => c.name))
    expect(suggestCities('a', 5)).toHaveLength(5)
    expect(suggestCities('zzzz')).toEqual([])
  })

  it('has no duplicate cities', () => {
    const keys = CANADIAN_CITIES.map((c) => `${c.name}|${c.region}`)
    expect(new Set(keys).size).toBe(keys.length)
  })
})
