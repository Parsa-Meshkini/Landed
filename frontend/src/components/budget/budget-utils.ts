import type { BudgetCategory, BudgetEntryOut, BudgetEntryType, BudgetSummary, CategoryTotal } from '@/types/models'

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
export const MAX_CENTS = 100_000_000

export const EXPENSE_CATEGORIES: BudgetCategory[] = [
  'RENT', 'PHONE', 'GROCERIES', 'TRANSIT', 'UTILITIES', 'TUITION_BOOKS', 'EMERGENCY_FUND', 'SAVINGS', 'OTHER',
]
export const INCOME_CATEGORIES: BudgetCategory[] = ['INCOME', 'SAVINGS']

export function currentMonth(now = new Date()): string {
  return now.toISOString().slice(0, 7)
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}

export function formatMonth(month: string, locale: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  )
}

export function formatCents(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD' }).format(cents / 100)
}

export function formatPercent(ratio: number, locale: string, digits = 0): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(ratio)
}

/** "1,250.50" -> 125050. Returns null for anything that is not a plain amount with <= 2 decimals. */
export function parseDollars(input: string): number | null {
  const cleaned = input.trim().replace(/[\s,$]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}

/** Client-side mirror of the server aggregation, used for optimistic updates. */
export function summarize(month: string, entries: BudgetEntryOut[]): BudgetSummary {
  const sum = (type: BudgetEntryType) =>
    entries.filter((e) => e.entry_type === type).reduce((total, e) => total + e.amount_cents, 0)
  const income = sum('INCOME')
  const expense = sum('EXPENSE')
  const net = income - expense
  const totals = new Map<string, CategoryTotal>()
  for (const e of entries) {
    const key = `${e.category}|${e.entry_type}`
    const row = totals.get(key) ?? { category: e.category, entry_type: e.entry_type, total_cents: 0 }
    row.total_cents += e.amount_cents
    totals.set(key, row)
  }
  const categories = [...totals.values()].sort(
    (a, b) =>
      b.total_cents - a.total_cents || a.category.localeCompare(b.category) || a.entry_type.localeCompare(b.entry_type),
  )
  return {
    month,
    income_cents: income,
    expense_cents: expense,
    net_cents: net,
    savings_rate: income ? Math.round((net / income) * 10000) / 10000 : 0,
    categories,
    entries,
  }
}

export interface Preset {
  id: string
  category: BudgetCategory
  /** Typical monthly amount in dollars, shown as a hint only (never prefilled as data). */
  typical: number
}

export const PRESETS: Preset[] = [
  { id: 'rent', category: 'RENT', typical: 1100 },
  { id: 'phone', category: 'PHONE', typical: 50 },
  { id: 'transit', category: 'TRANSIT', typical: 156 },
  { id: 'groceries', category: 'GROCERIES', typical: 350 },
  { id: 'utilities', category: 'UTILITIES', typical: 90 },
  { id: 'tuition', category: 'TUITION_BOOKS', typical: 400 },
  { id: 'emergency', category: 'EMERGENCY_FUND', typical: 100 },
]

export type RunwayResult =
  | { kind: 'empty' }
  | { kind: 'noExpenses'; savingsCents: number }
  | { kind: 'noSavings'; livingCents: number }
  | { kind: 'ok'; months: number; savingsCents: number; livingCents: number }

/**
 * Savings runway = (positive net this month + money moved into emergency fund/savings as expenses)
 * divided by monthly living expenses (expenses excluding those transfers).
 */
export function computeRunway(summary: BudgetSummary): RunwayResult {
  if (summary.entries.length === 0) return { kind: 'empty' }
  const setAside = summary.categories
    .filter((c) => c.entry_type === 'EXPENSE' && (c.category === 'EMERGENCY_FUND' || c.category === 'SAVINGS'))
    .reduce((total, c) => total + c.total_cents, 0)
  const savingsCents = Math.max(summary.net_cents, 0) + setAside
  const livingCents = summary.expense_cents - setAside
  if (livingCents <= 0) return { kind: 'noExpenses', savingsCents }
  if (savingsCents <= 0) return { kind: 'noSavings', livingCents }
  return { kind: 'ok', months: savingsCents / livingCents, savingsCents, livingCents }
}

export type UtilizationBand = 'good' | 'watch' | 'high'

export function utilizationBand(percent: number): UtilizationBand {
  if (percent < 30) return 'good'
  if (percent <= 50) return 'watch'
  return 'high'
}
