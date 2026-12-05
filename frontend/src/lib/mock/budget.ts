/**
 * Owned by P-4.1 (budget: /budget, /budget/{entry_id}). Mirrors backend/app/services/budget_service.py:
 * per-user entries, monthly aggregation, category totals sorted by size, savings_rate rounded to
 * 4 places, INVALID_BUDGET_ENTRY / BUDGET_ENTRY_NOT_FOUND / VALIDATION_ERROR errors.
 */
import type {
  BudgetCategory,
  BudgetEntryCreate,
  BudgetEntryOut,
  BudgetEntryType,
  BudgetSummary,
  CategoryTotal,
} from '@/types/models'
import { currentUser, fail, featureState, newId, saveDb, type MockRoute } from './db'

type BudgetState = Record<string, BudgetEntryOut[]> // userId -> entries (newest first)

const state = () => featureState<BudgetState>('budget', () => ({}))

const CATEGORIES: BudgetCategory[] = [
  'INCOME', 'SAVINGS', 'RENT', 'PHONE', 'GROCERIES', 'TRANSIT', 'UTILITIES', 'TUITION_BOOKS', 'EMERGENCY_FUND', 'OTHER',
]
const ENTRY_TYPES: BudgetEntryType[] = ['INCOME', 'EXPENSE']
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

function invalid(message: string): never {
  return fail(422, 'VALIDATION_ERROR', message)
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7)
}

function summarize(month: string, entries: BudgetEntryOut[]): BudgetSummary {
  const inMonth = entries.filter((e) => e.month === month)
  const sum = (type: BudgetEntryType) =>
    inMonth.filter((e) => e.entry_type === type).reduce((total, e) => total + e.amount_cents, 0)
  const income = sum('INCOME')
  const expense = sum('EXPENSE')
  const net = income - expense
  const totals = new Map<string, CategoryTotal>()
  for (const e of inMonth) {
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
    entries: inMonth,
  }
}

export const routes: MockRoute[] = [
  [
    'GET',
    /^\/budget$/,
    ({ query }) => {
      const userId = currentUser().id
      const month = query.month === undefined || query.month === '' ? currentMonth() : String(query.month)
      if (!MONTH_RE.test(month)) invalid('month must be YYYY-MM')
      return summarize(month, state()[userId] ?? [])
    },
  ],
  [
    'POST',
    /^\/budget$/,
    ({ body }) => {
      const userId = currentUser().id
      const b = (body ?? {}) as Partial<BudgetEntryCreate>
      if (typeof b.month !== 'string' || !MONTH_RE.test(b.month)) invalid('month must be YYYY-MM')
      if (!b.category || !CATEGORIES.includes(b.category)) invalid('Unknown category')
      if (!b.entry_type || !ENTRY_TYPES.includes(b.entry_type)) invalid('Unknown entry_type')
      if (!Number.isInteger(b.amount_cents) || b.amount_cents! <= 0 || b.amount_cents! > 100_000_000) {
        invalid('amount_cents must be between 1 and 100000000')
      }
      if (b.label != null && (typeof b.label !== 'string' || b.label.length > 120)) invalid('label is too long')
      if (b.category === 'INCOME' && b.entry_type !== 'INCOME') {
        fail(422, 'INVALID_BUDGET_ENTRY', 'The INCOME category requires entry_type INCOME')
      }
      if (b.entry_type === 'INCOME' && b.category !== 'INCOME' && b.category !== 'SAVINGS') {
        fail(422, 'INVALID_BUDGET_ENTRY', 'INCOME entries must use the INCOME or SAVINGS category')
      }
      const entry: BudgetEntryOut = {
        id: newId(),
        month: b.month,
        category: b.category,
        entry_type: b.entry_type,
        amount_cents: b.amount_cents!,
        label: b.label?.trim() || null,
        created_at: new Date().toISOString(),
      }
      ;(state()[userId] ??= []).unshift(entry)
      saveDb()
      return entry
    },
  ],
  [
    'DELETE',
    /^\/budget\/([^/]+)$/,
    ({ params }) => {
      const userId = currentUser().id
      const list = state()[userId] ?? []
      const index = list.findIndex((e) => e.id === params[0])
      if (index === -1) fail(404, 'BUDGET_ENTRY_NOT_FOUND', 'Budget entry not found')
      list.splice(index, 1)
      saveDb()
      return undefined
    },
  ],
]
