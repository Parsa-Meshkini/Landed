import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import { campusPlan, db, setPlan } from '@/lib/mock/db'
import { buildMinimalPdf } from '@/lib/mock/reports'
import type { LandlordReportOut, ReportVerifyResponse } from '@/types/models'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

async function signIn(plus: boolean) {
  const res = await registerAisha(true)
  if (plus) setPlan(db.users[res.user.id].user, campusPlan())
}

beforeEach(async () => {
  await resetWorld()
})
afterEach(() => vi.restoreAllMocks())

describe('/reports', () => {
  it('shows a labelled sample and an upgrade link to Free users, and no generate form', async () => {
    await signIn(false)
    renderAppAt('/reports')
    const free = await screen.findByTestId('reports-free')
    expect(within(free).getByText('Sample', { selector: 'p' })).toBeInTheDocument()
    expect(within(free).getByRole('link', { name: /upgrade/i })).toHaveAttribute('href', '/settings')
    expect(screen.queryByRole('button', { name: /generate report/i })).not.toBeInTheDocument()
  })

  it('shows the sample providers in the page language, not always English (#38)', async () => {
    await signIn(false)
    renderAppAt('/reports')
    const free = await screen.findByTestId('reports-free')
    expect(within(free).getByText('Sample Mobile')).toBeInTheDocument()
    await act(() => i18n.changeLanguage('fa'))
    expect(within(free).getByText('اپراتور نمونه')).toBeInTheDocument()
    expect(within(free).queryByText('Sample Mobile')).not.toBeInTheDocument()
    expect(within(free).queryByText('Sample Credit Builder')).not.toBeInTheDocument()
  })

  it('rejects creation for Free users with PLUS_REQUIRED (gating mirrors the API)', async () => {
    await signIn(false)
    await expect(api.post('/reports/landlord', { expires_in_days: 30 })).rejects.toMatchObject({ code: 'PLUS_REQUIRED' })
  })

  it('shows the empty state, then generates a report with the default 30-day expiry', async () => {
    await signIn(true)
    const user = userEvent.setup()
    renderAppAt('/reports')
    expect(screen.getByRole('status', { name: '' })).toBeInTheDocument()
    expect(await screen.findByTestId('reports-empty')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /30 days/i })).toBeChecked()

    await user.click(screen.getByRole('button', { name: /generate report/i }))
    const card = await screen.findByTestId('report-card')
    expect(within(card).getByTestId('report-status')).toHaveTextContent('Active')
    expect(within(card).getByText(/LND-[A-Z0-9]{4}-[A-Z0-9]{4}/)).toBeInTheDocument()
    expect(screen.queryByTestId('reports-empty')).not.toBeInTheDocument()
    const list = await api.get<{ reports: LandlordReportOut[] }>('/reports/landlord')
    const days = (Date.parse(list.reports[0].expires_at) - Date.parse(list.reports[0].created_at)) / 86_400_000
    expect(Math.round(days)).toBe(30)
  })

  it('supports a 7-day expiry', async () => {
    await signIn(true)
    const user = userEvent.setup()
    renderAppAt('/reports')
    await screen.findByTestId('reports-empty')
    await user.click(screen.getByRole('radio', { name: /7 days/i }))
    await user.click(screen.getByRole('button', { name: /generate report/i }))
    await screen.findByTestId('report-card')
    const { reports } = await api.get<{ reports: LandlordReportOut[] }>('/reports/landlord')
    expect(Math.round((Date.parse(reports[0].expires_at) - Date.parse(reports[0].created_at)) / 86_400_000)).toBe(7)
  })

  it('copies a share link built from this origin and announces it', async () => {
    await signIn(true)
    const created = await api.post<LandlordReportOut>('/reports/landlord', { expires_in_days: 30 })
    const writeText = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderAppAt('/reports')
    await user.click(await screen.findByRole('button', { name: /copy share link/i }))
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/verify/${created.verify_token}`)
    await waitFor(() => expect(screen.getByText('Link copied to clipboard.')).toBeInTheDocument())
  })

  it('revokes only after confirmation', async () => {
    await signIn(true)
    await api.post('/reports/landlord', { expires_in_days: 30 })
    const user = userEvent.setup()
    renderAppAt('/reports')
    await user.click(await screen.findByRole('button', { name: /revoke link/i }))
    const dialog = screen.getByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: /keep link/i }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('report-status')).toHaveTextContent('Active')

    await user.click(screen.getByRole('button', { name: /revoke link/i }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /^revoke link$/i }))
    await waitFor(() => expect(screen.getByTestId('report-status')).toHaveTextContent('Revoked'))
  })

  it('downloads the PDF with the verification id in the filename', async () => {
    await signIn(true)
    const created = await api.post<LandlordReportOut>('/reports/landlord', { expires_in_days: 30 })
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const names: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    const user = userEvent.setup()
    renderAppAt('/reports')
    await user.click(await screen.findByRole('button', { name: /download pdf/i }))
    await waitFor(() => expect(names).toEqual([`landed-credit-progress-${created.snapshot.verification_id}.pdf`]))
  })

  it('shows an error with Retry when the list fails', async () => {
    await signIn(true)
    const spy = vi.spyOn(api, 'get').mockRejectedValue(new Error('boom'))
    const user = userEvent.setup()
    renderAppAt('/reports')
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent(/could not load/i)
    spy.mockRestore()
    await user.click(screen.getByRole('button', { name: /retry/i }))
    expect(await screen.findByTestId('reports-empty')).toBeInTheDocument()
  })
})

describe('mock PDF', () => {
  it('is a structurally valid PDF', () => {
    const text = new TextDecoder().decode(buildMinimalPdf(['Hello (world)']))
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    const xref = Number(/startxref\n(\d+)/.exec(text)?.[1])
    expect(text.slice(xref, xref + 4)).toBe('xref')
  })
})

describe('/verify/:token', () => {
  async function makeReport() {
    await signIn(true)
    return api.post<LandlordReportOut>('/reports/landlord', { expires_in_days: 7 })
  }
  async function asLandlord() {
    const { setAccessToken } = await import('@/lib/api-client')
    setAccessToken(null)
  }

  it('shows a valid report without login, with the honesty note and no app shell', async () => {
    const r = await makeReport()
    await asLandlord()
    renderAppAt(`/verify/${r.verify_token}`)
    const valid = await screen.findByTestId('verify-valid')
    expect(within(valid).getByRole('heading', { level: 1 })).toHaveTextContent('Aisha')
    expect(within(valid).getByTestId('report-status')).toHaveTextContent('Valid')
    expect(within(valid).getByText(r.snapshot.verification_id)).toBeInTheDocument()
    expect(screen.getByTestId('verify-note')).toHaveTextContent(/logged by the applicant.*not verified.*not reported to a credit bureau/i)
    expect(screen.getByRole('button', { name: /print/i })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('explains revoked and expired links without showing the snapshot', async () => {
    const r = await makeReport()
    await api.delete(`/reports/landlord/${r.id}`)
    await asLandlord()
    const { unmount } = renderAppAt(`/verify/${r.verify_token}`)
    expect(await screen.findByText('This report was revoked')).toBeInTheDocument()
    expect(screen.queryByText('Aisha')).not.toBeInTheDocument()
    unmount()
  })

  it('explains an expired link', async () => {
    const r = await makeReport()
    await asLandlord()
    const stored = (db.feature.reports as { reports: { expires_at: string; revoked_at: string | null }[] }).reports[0]
    stored.expires_at = new Date(Date.now() - 1000).toISOString()
    renderAppAt(`/verify/${r.verify_token}`)
    expect(await screen.findByText('This report has expired')).toBeInTheDocument()
    const res = await api.get<ReportVerifyResponse>(`/reports/verify/${r.verify_token}`, { auth: false })
    expect(res.snapshot).toBeNull()
  })

  it('shows a not-found state for an unknown token', async () => {
    renderAppAt('/verify/nope')
    expect(await screen.findByText('This link is not valid')).toBeInTheDocument()
  })

  it('renders in Farsi with dir=rtl', async () => {
    const r = await makeReport()
    await asLandlord()
    await act(() => i18n.changeLanguage('fa'))
    renderAppAt(`/verify/${r.verify_token}`)
    await screen.findByTestId('verify-valid')
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Aisha')
    expect(screen.getByText('معتبر')).toBeInTheDocument()
  })
})
