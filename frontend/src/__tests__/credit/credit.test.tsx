import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, setAccessToken } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { campusPlan, db, setPlan } from '@/lib/mock'
import { backdateMockCreditAccount } from '@/lib/mock/credit'
import { buildChartRows } from '@/components/credit/chartData'
import { SLOW, SLOW_TEST, holdGet, registerAisha, renderAppAt, resetWorld } from '../auth/helpers'
import type { CreditAccountOut, CreditOverview } from '@/types/models'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)

async function signIn(plus: boolean, seed?: () => Promise<unknown>) {
  const res = await registerAisha(true)
  if (plus) setPlan(db.users[res.user.id].user, campusPlan())
  await seed?.()
  setAccessToken(null) // reload: the provider restores the session through the mock cookie
}

const period = new Date().toISOString().slice(0, 7)
const phoneBody = { type: 'PHONE_BILL', provider_name: 'Fido', monthly_amount_cents: 4500, billing_day: 5 } as const

async function plusToken() {
  const res = await registerAisha(true)
  setPlan(db.users[res.user.id].user, campusPlan())
  return res
}

describe('mock credit backend', () => {
  it('serves a labelled sample to Free users and blocks writes with PLUS_REQUIRED', async () => {
    await registerAisha(true)
    const o = await api.get<CreditOverview>('/credit/overview')
    expect(o).toMatchObject({ preview: true, is_plus: false, readiness_tier: 'BUILDING', accounts: [] })
    await expect(api.post('/credit/accounts', phoneBody)).rejects.toMatchObject({ status: 403, code: 'PLUS_REQUIRED' })
  })

  it('validates like the real schemas', async () => {
    await plusToken()
    await expect(api.post('/credit/accounts', { ...phoneBody, provider_name: 'Acme' })).rejects.toMatchObject({ status: 422, code: 'UNSUPPORTED_CARRIER' })
    await expect(api.post('/credit/accounts', { ...phoneBody, billing_day: 29 })).rejects.toMatchObject({ status: 422 })
    await expect(
      api.post('/credit/accounts', { type: 'SECURED_LINE', provider_name: 'X', monthly_amount_cents: 2000, billing_day: 1 }),
    ).rejects.toMatchObject({ code: 'INVALID_SECURED_AMOUNT' })
    const acct = await api.post<CreditAccountOut>('/credit/accounts', { ...phoneBody, provider_name: ' fido ' })
    expect(acct.provider_name).toBe('Fido')
    const body = { credit_account_id: acct.id, period_month: period, amount_cents: 4500, status: 'ON_TIME' }
    await api.post('/credit/payments', body)
    await expect(api.post('/credit/payments', body)).rejects.toMatchObject({ status: 409, code: 'PAYMENT_ALREADY_LOGGED' })
    await expect(api.post('/credit/payments', { ...body, period_month: '2999-01' })).rejects.toMatchObject({ code: 'INVALID_PERIOD' })
    // No backfilling months from before the account was added (#55).
    await expect(api.post('/credit/payments', { ...body, period_month: '2020-01' })).rejects.toMatchObject({ code: 'INVALID_PERIOD' })
    await api.patch(`/credit/accounts/${acct.id}`, { active: false })
    await expect(api.post('/credit/payments', { ...body, period_month: '2020-01' })).rejects.toMatchObject({ code: 'CREDIT_ACCOUNT_INACTIVE' })
    await expect(api.patch('/credit/accounts/nope', { active: true })).rejects.toBeInstanceOf(ApiError)
  })

  it('computes tier, streak and a 12-month projection like the engine', async () => {
    await plusToken()
    const acct = await api.post<CreditAccountOut>('/credit/accounts', phoneBody)
    backdateMockCreditAccount(acct.id, 2)
    const now = new Date()
    for (let i = 0; i < 3; i++) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7)
      await api.post('/credit/payments', { credit_account_id: acct.id, period_month: d, amount_cents: 4500, status: 'ON_TIME' })
    }
    const o = await api.get<CreditOverview>('/credit/overview')
    expect(o).toMatchObject({ readiness_tier: 'BUILDING', on_time_streak_months: 3, reported_months: 3, on_time_rate: 1 })
    expect(o.score_range).toEqual([565, 685])
    const last = o.trajectory.at(-1)
    expect(last).toMatchObject({ month_index: 12, projected: true })
    expect(o.trajectory.filter((p) => !p.projected)).toHaveLength(3)
    expect(o.factors.map((f) => f.impact)).toEqual(['positive', 'neutral', 'neutral', 'neutral'])
  })
})

describe('chart data', () => {
  it('joins the projection to the last logged point', () => {
    const rows = buildChartRows([
      { month_index: 0, period_month: '2026-01', tier: 'THIN_FILE', score_range: [600, 680], projected: false },
      { month_index: 1, period_month: '2026-02', tier: 'THIN_FILE', score_range: [610, 680], projected: true },
    ])
    expect(rows[0].actualMid).toBe(640)
    expect(rows[0].projectedMid).toBe(640)
    expect(rows[1].actualMid).toBeNull()
    expect(rows[1].projectedMid).toBe(645)
  })
})

describe('/credit page', () => {
  it('shows a skeleton while loading', async () => {
    await signIn(true)
    const hold = holdGet('/credit/overview')
    try {
      renderAppAt('/credit')
      expect(await screen.findByText('Loading your credit builder', {}, SLOW)).toBeInTheDocument()
      hold.release()
      await screen.findByTestId('credit-tier', {}, SLOW)
    } finally {
      hold.restore()
    }
  }, SLOW_TEST)

  it('shows the labelled preview with upgrade CTA and locked tools to Free users', async () => {
    await signIn(false)
    renderAppAt('/credit')
    expect(await screen.findByTestId('credit-preview-banner')).toBeInTheDocument()
    expect(screen.getByText(/Not reported to credit bureaus yet/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Upgrade to Landed Plus' })[0]).toHaveAttribute('href', '/settings')
    expect(screen.getByText(/Campus Pass code/)).toBeInTheDocument()
    expect(screen.getAllByText('Sample data').length).toBeGreaterThan(0)
    expect(screen.getByTestId('credit-range')).toHaveTextContent('–')
    expect(within(screen.getByTestId('credit-locked')).getByRole('button', { name: 'Add phone bill' })).toBeDisabled()
    expect(screen.queryByTestId('credit-checkin')).not.toBeInTheDocument()
  })

  it('shows an error state with Retry', async () => {
    await signIn(true)
    const spy = vi.spyOn(api, 'get').mockRejectedValueOnce(new ApiError(500, 'X', 'boom')).mockRejectedValueOnce(new ApiError(500, 'X', 'boom'))
    const user = userEvent.setup()
    renderAppAt('/credit')
    const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
    expect(alert).toHaveTextContent("We couldn't load your credit builder.")
    spy.mockRestore()
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByTestId('credit-tier')).toHaveTextContent('No file')
  })

  it('saves a French "45,50" phone bill as 45.50 dollars, not 45 (#56)', async () => {
    await signIn(true)
    await act(() => i18n.changeLanguage('fr'))
    const user = userEvent.setup()
    renderAppAt('/credit')
    await user.click(await screen.findByRole('button', { name: 'Ajouter la facture de téléphone' }, SLOW))
    await user.selectOptions(screen.getByLabelText('Fournisseur'), 'Koodo')
    await user.type(screen.getByLabelText('Facture mensuelle (CAD)'), '45,50')
    await user.click(screen.getByRole('button', { name: 'Enregistrer le compte' }))
    await waitFor(async () => {
      const { accounts } = await api.get<CreditOverview>('/credit/overview')
      expect(accounts.map((a) => a.monthly_amount_cents)).toEqual([4550])
    })
  })

  it('lets a Plus user add a phone bill and log a payment, once per month', async () => {
    await signIn(true)
    const user = userEvent.setup()
    renderAppAt('/credit')
    expect(await screen.findByTestId('credit-accounts-empty')).toBeInTheDocument()
    expect(screen.queryByTestId('credit-preview-banner')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add phone bill' }))
    await user.click(screen.getByRole('button', { name: 'Save account' }))
    expect(await screen.findByText('Choose your carrier.')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Carrier'), 'Koodo')
    await user.type(screen.getByLabelText('Monthly bill (CAD)'), '55')
    await user.click(screen.getByRole('button', { name: 'Save account' }))
    expect(await screen.findByText('Account saved.')).toBeInTheDocument()
    expect(screen.getAllByText('Koodo').length).toBeGreaterThan(0)

    const checkin = await screen.findByTestId('credit-checkin')
    await user.click(within(checkin).getByRole('button', { name: "I paid this month's bill" }))
    expect(await screen.findByText(/Payment logged/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('credit-tier')).toHaveTextContent('Thin file'))
    expect(within(screen.getByTestId('credit-checkin')).getByRole('button', { name: "I paid this month's bill" })).toBeDisabled()
    expect(within(screen.getByTestId('credit-checkin')).getByText(/Logged for this month/)).toBeInTheDocument()
  })

  it('logs a late payment honestly and pauses an account', async () => {
    await signIn(true, () => api.post('/credit/accounts', phoneBody))
    const user = userEvent.setup()
    renderAppAt('/credit')
    // The page refetches on mount, so wait for this test's fresh data rather than a cached copy.
    const late = await screen.findByRole('button', { name: 'I paid it late' })
    await user.click(late)
    expect(await screen.findByText(/Late payment logged/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Pause Fido' }))
    expect(await screen.findByText('Account paused.')).toBeInTheDocument()
    expect(screen.getByText('Paused')).toBeInTheDocument()
  })

  it('renders in Farsi with dir=rtl', async () => {
    await signIn(true)
    renderAppAt('/credit')
    await screen.findByTestId('credit-tier')
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(await screen.findByRole('heading', { level: 1, name: 'سازنده اعتبار' })).toBeInTheDocument()
  })
})
