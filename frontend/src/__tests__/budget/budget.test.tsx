import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computeRunway, parseDollars, summarize, utilizationBand } from '@/components/budget/budget-utils'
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
  it('parses dollars to cents', () => {
    expect(parseDollars('1,250.50')).toBe(125050)
    expect(parseDollars('12.345')).toBeNull()
    expect(parseDollars('abc')).toBeNull()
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

  it('renders right-to-left in Farsi', async () => {
    await open()
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('heading', { level: 1, name: 'بودجه' })).toBeInTheDocument()
  })
})
