import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computeRunway, summarize, utilizationBand } from '@/components/budget/budget-utils'
import { amountPlaceholder, formatAmountInput, parseAmount } from '@/lib/amount'
import { api } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

const month = new Date().toISOString().slice(0, 7)

beforeEach(async () => {
  await resetWorld()
  await registerAisha(true)
})

async function open(path = '/budget') {
  renderAppAt(path)
  await screen.findByTestId('summary-strip', undefined, { timeout: 4000 })
}

describe('budget utils', () => {
  it('parses dollars to cents in English', () => {
    expect(parseAmount('1,250.50', 'en')).toBe(125050)
    expect(parseAmount('$1,250', 'en')).toBe(125000)
    expect(parseAmount('12', 'en')).toBe(1200)
    expect(parseAmount('12.5', 'en')).toBe(1250)
    expect(parseAmount('12.345', 'en')).toBeNull()
    expect(parseAmount('abc', 'en')).toBeNull()
    expect(parseAmount('-5', 'en')).toBeNull()
    expect(parseAmount('1,25,0', 'en')).toBeNull()
    // A comma with two digits after it can only be a decimal mark, never 1 250 dollars (#56).
    expect(parseAmount('12,50', 'en')).toBe(1250)
  })
  it.each(['fr', 'es'])('parses decimal commas and grouped thousands in %s (#56)', (locale) => {
    expect(parseAmount('12,50', locale)).toBe(1250)
    expect(parseAmount('45,5', locale)).toBe(4550)
    expect(parseAmount('1 100,50', locale)).toBe(110050)
    expect(parseAmount('1\u202f100,50', locale)).toBe(110050)
    expect(parseAmount('1\u00a0100,50 $', locale)).toBe(110050)
    expect(parseAmount('1.100,50', locale)).toBe(110050)
    expect(parseAmount('1.100', locale)).toBe(110000)
    expect(parseAmount('12.50', locale)).toBe(1250)
    expect(parseAmount('12,345', locale)).toBeNull()
    expect(parseAmount('1,100,50', locale)).toBeNull()
    expect(parseAmount('1.10.0', locale)).toBeNull()
  })
  it('reads Persian digits and separators', () => {
    expect(parseAmount('۱۲٫۵۰', 'fa')).toBe(1250)
    expect(parseAmount('۱٬۱۰۰', 'fa')).toBe(110000)
  })
  it('round-trips the prefill and shows locale placeholders', () => {
    for (const locale of ['en', 'fr', 'es', 'fa', 'hi', 'zh']) {
      expect(parseAmount(formatAmountInput(123456, locale), locale)).toBe(123456)
      expect(parseAmount(amountPlaceholder(100_000, locale), locale)).toBe(100_000)
    }
    expect(formatAmountInput(4550, 'fr')).toBe('45,50')
    expect(formatAmountInput(110000, 'es')).toBe('1100')
    expect(amountPlaceholder(0, 'fr')).toBe('0,00')
    expect(amountPlaceholder(0, 'en')).toBe('0.00')
  })
  it('bands and runway', () => {
    expect(utilizationBand(29.9)).toBe('good')
    expect(utilizationBand(30)).toBe('watch')
    expect(utilizationBand(50.1)).toBe('high')
    expect(computeRunway(summarize(month, [])).kind).toBe('empty')
  })
})

describe('mock budget API', () => {
  it('aggregates and validates', async () => {
    await api.post('/budget', { month, category: 'INCOME', entry_type: 'INCOME', amount_cents: 200000 })
    await api.post('/budget', { month, category: 'RENT', entry_type: 'EXPENSE', amount_cents: 80000 })
    const s = await api.get<ReturnType<typeof summarize>>('/budget', { query: { month } })
    expect(s.net_cents).toBe(120000)
    expect(s.savings_rate).toBe(0.6)
    expect(s.categories[0].category).toBe('INCOME')
    await expect(
      api.post('/budget', { month, category: 'INCOME', entry_type: 'EXPENSE', amount_cents: 100 }),
    ).rejects.toMatchObject({ code: 'INVALID_BUDGET_ENTRY' })
    await expect(api.delete('/budget/nope')).rejects.toMatchObject({ code: 'BUDGET_ENTRY_NOT_FOUND' })
  })
})

describe('BudgetPage', () => {
  it('shows empty states, then adds an entry via preset and updates totals and chart', async () => {
    const user = userEvent.setup()
    await open()
    expect(screen.getByTestId('entries-empty')).toBeInTheDocument()
    expect(screen.getByTestId('chart-empty')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Rent' }))
    expect(screen.getByLabelText(/Note/)).toHaveValue('Monthly rent')
    // The quick-add button fills in the typical amount (#31): no typing needed.
    expect(screen.getByLabelText('Amount (CAD)')).toHaveValue('1100')
    await user.click(screen.getByRole('button', { name: 'Add entry' }))
    await waitFor(() => expect(screen.getByTestId('summary-expenses')).toHaveTextContent('$1,100.00'))
    expect(screen.getByTestId('chart-total')).toHaveTextContent('$1,100.00')
    expect(screen.getAllByTestId('legend-item')).toHaveLength(1)
    expect(screen.getByTestId('chart-summary')).toHaveTextContent('Rent')
  })

  it('validates the amount', async () => {
    const user = userEvent.setup()
    await open()
    await user.click(screen.getByRole('button', { name: 'Add entry' }))
    expect(screen.getByText('Enter an amount.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Amount (CAD)'), '1.234')
    await user.click(screen.getByRole('button', { name: 'Add entry' }))
    expect(screen.getByText(/two decimals/)).toBeInTheDocument()
  })

  it('states the upper limit in Canadian dollars (#66)', async () => {
    const user = userEvent.setup()
    await open()
    await user.type(screen.getByLabelText('Amount (CAD)'), '2000000')
    await user.click(screen.getByRole('button', { name: 'Add entry' }))
    expect(screen.getByText('The amount can be at most CA$1,000,000.')).toBeInTheDocument()
  })

  it('removes an entry with undo', async () => {
    await api.post('/budget', { month: '2025-07', category: 'PHONE', entry_type: 'EXPENSE', amount_cents: 5000, label: 'Fido' })
    const user = userEvent.setup()
    await open('/budget?month=2025-07')
    await screen.findByText('Fido')
    await user.click(screen.getByRole('button', { name: 'Delete Fido' }))
    expect(screen.queryByText('Fido')).not.toBeInTheDocument()
    expect(screen.getByTestId('summary-expenses')).toHaveTextContent('$0.00')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Fido')).toBeInTheDocument()
  })

  it('deletes for real after the undo window', async () => {
    await api.post('/budget', { month: '2025-06', category: 'PHONE', entry_type: 'EXPENSE', amount_cents: 5000, label: 'Fido' })
    const user = userEvent.setup()
    await open('/budget?month=2025-06')
    await user.click(await screen.findByRole('button', { name: 'Delete Fido' }))
    await waitFor(
      async () => expect((await api.get<{ entries: unknown[] }>('/budget', { query: { month: '2025-06' } })).entries).toHaveLength(0),
      { timeout: 9000 },
    )
  }, 12000)

  it('navigates months and keeps ?month= in the URL', async () => {
    const user = userEvent.setup()
    await open('/budget?month=2026-03')
    expect(screen.getByText('March 2026')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(await screen.findByText('April 2026')).toBeInTheDocument()
    expect(window.location.search).toBe('?month=2026-04')
  })

  it('shows an error with retry', async () => {
    const original = api.get.bind(api)
    let fail = true
    const spy = vi.spyOn(api, 'get').mockImplementation((path, options) =>
      fail && path === '/budget' ? Promise.reject(new Error('boom')) : original(path, options),
    )
    renderAppAt('/budget?month=2025-01') // a month no earlier test cached
    const alert = await screen.findByRole('alert', undefined, { timeout: 4000 })
    expect(alert).toHaveTextContent('could not load your budget')
    fail = false
    await userEvent.setup().click(within(alert).getByRole('button', { name: 'Retry' }))
    await screen.findByTestId('summary-strip', undefined, { timeout: 4000 })
    spy.mockRestore()
  })

  it('credit utilization shows bands and the under-30 target', async () => {
    const user = userEvent.setup()
    await open()
    expect(screen.getByTestId('utilization-hint')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Credit limit (CAD)'), '1000')
    await user.type(screen.getByLabelText('Card balance (CAD)'), '600')
    expect(screen.getByTestId('utilization-percent')).toHaveTextContent('60.0%')
    expect(screen.getByTestId('utilization-band')).toHaveTextContent('High')
    expect(screen.getByTestId('utilization-target')).toHaveTextContent('$299.99')
    await user.clear(screen.getByLabelText('Card balance (CAD)'))
    await user.type(screen.getByLabelText('Card balance (CAD)'), '100')
    expect(screen.getByTestId('utilization-band')).toHaveTextContent('Good')
  })

  it('saves a French "12,50" as 12.50 dollars, not 1,250 (#56)', async () => {
    const user = userEvent.setup()
    await open()
    await act(() => i18n.changeLanguage('fr'))
    const amount = screen.getByLabelText('Montant (CAD)')
    expect(amount).toHaveAttribute('placeholder', '0,00')
    await user.type(amount, '12,50')
    await user.click(screen.getByRole('button', { name: 'Ajouter' }))
    await waitFor(async () => {
      const saved = await api.get<{ entries: { amount_cents: number }[] }>('/budget', { query: { month } })
      expect(saved.entries.map((e) => e.amount_cents)).toEqual([1250])
    })
  })

  it('renders right-to-left in Farsi', async () => {
    await open()
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('heading', { level: 1, name: 'بودجه' })).toBeInTheDocument()
  })
})
