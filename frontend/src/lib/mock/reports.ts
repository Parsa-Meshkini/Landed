/**
 * Owned by P-3.2 (landlord reports: /reports/landlord, /reports/verify/{token}).
 * Mirrors backend `report_service.py` / `api/v1/reports.py`:
 *  - list is open to every plan; create + pdf need Plus (403 PLUS_REQUIRED); revoke is idempotent
 *  - verify is public: unknown token -> 404 REPORT_NOT_FOUND; expired/revoked -> status with snapshot null
 *  - the snapshot is frozen at creation time.
 *
 * Shared key with credit.ts: this module only READS `db.feature.credit` (never creates it) and
 * accepts `{ accounts: [{id, type, provider_name, active?}], payments: [{credit_account_id,
 * period_month, status}] }`. When that is absent or empty it falls back to a plausible sample.
 */
import type { LandlordReportOut, ReadinessTier, ReportAccountLine, ReportSnapshot, ReportVerifyResponse } from '@/types/models'
import { currentUser, db, fail, featureState, newId, saveDb, type MockRoute } from './db'

interface StoredReport {
  id: string
  user_id: string
  verify_token: string
  created_at: string
  expires_at: string
  revoked_at: string | null
  snapshot: ReportSnapshot
}

interface ReportsState {
  reports: StoredReport[]
}

const DAY_MS = 86_400_000
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function state() {
  return featureState<ReportsState>('reports', () => ({ reports: [] }))
}

function randomChars(count: number, alphabet: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(count))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

function newVerificationId() {
  return `LND-${randomChars(4, ID_ALPHABET)}-${randomChars(4, ID_ALPHABET)}`
}

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function statusOf(report: StoredReport, now = Date.now()): LandlordReportOut['status'] {
  if (report.revoked_at) return 'REVOKED'
  return Date.parse(report.expires_at) <= now ? 'EXPIRED' : 'ACTIVE'
}

function toOut(report: StoredReport): LandlordReportOut {
  return {
    id: report.id,
    verify_token: report.verify_token,
    verify_url: `${window.location.origin}/verify/${report.verify_token}`,
    status: statusOf(report),
    created_at: report.created_at,
    expires_at: report.expires_at,
    revoked_at: report.revoked_at,
    snapshot: report.snapshot,
  }
}

function requirePlus() {
  const user = currentUser()
  if (!user.plan.is_plus) fail(403, 'PLUS_REQUIRED', 'This feature needs Landed Plus or a Campus Pass')
  return user
}

function ownReport(userId: string, id: string) {
  const report = state().reports.find((r) => r.id === id && r.user_id === userId)
  return report ?? fail(404, 'REPORT_NOT_FOUND', 'Report not found')
}

// ---------------------------------------------------------------- snapshot
interface CreditAccountLike {
  id?: string
  type?: string
  provider_name?: string
  active?: boolean
}
interface CreditPaymentLike {
  credit_account_id?: string
  account_id?: string
  period_month?: string
  status?: string
}

function sampleAccounts(): ReportAccountLine[] {
  return [
    { type: 'PHONE_BILL', provider_name: 'Freedom Mobile', months_reported: 3, months_on_time: 3 },
    { type: 'SECURED_LINE', provider_name: 'Landed Credit Builder', months_reported: 3, months_on_time: 3 },
  ]
}

function tierFor(onTimeMonths: number, total: number): ReadinessTier {
  if (total === 0) return 'NO_FILE'
  if (onTimeMonths < 3) return 'THIN_FILE'
  return onTimeMonths < 6 ? 'BUILDING' : 'CREDIT_READY'
}

function buildSnapshot(name: string, now: Date): ReportSnapshot {
  const credit = db.feature.credit as { accounts?: CreditAccountLike[]; payments?: CreditPaymentLike[] } | undefined
  const accounts = Array.isArray(credit?.accounts) ? credit.accounts : []
  const payments = (Array.isArray(credit?.payments) ? credit.payments : []).filter(
    (p) => p.status === 'ON_TIME' || p.status === 'LATE',
  )
  const base = { full_name: name, generated_at: now.toISOString(), verification_id: newVerificationId() }

  if (payments.length === 0) {
    return {
      ...base,
      readiness_tier: 'BUILDING',
      months_on_time: 3,
      total_payments: 6,
      on_time_rate: 1,
      accounts: sampleAccounts(),
      on_time_streak_months: 3,
    }
  }

  const monthsOf = (accountId: string | undefined, onTimeOnly: boolean) =>
    new Set(
      payments
        .filter((p) => (p.credit_account_id ?? p.account_id) === accountId && (!onTimeOnly || p.status === 'ON_TIME'))
        .map((p) => p.period_month),
    ).size
  const lines: ReportAccountLine[] = accounts
    .filter((a) => (a.type === 'PHONE_BILL' || a.type === 'SECURED_LINE') && (a.active !== false || monthsOf(a.id, false) > 0))
    .map((a) => ({
      type: a.type as ReportAccountLine['type'],
      provider_name: a.provider_name ?? '',
      months_reported: monthsOf(a.id, false),
      months_on_time: monthsOf(a.id, true),
    }))
  const onTime = payments.filter((p) => p.status === 'ON_TIME')
  const onTimeMonths = new Set(onTime.map((p) => p.period_month)).size
  return {
    ...base,
    readiness_tier: tierFor(onTimeMonths, payments.length),
    months_on_time: onTimeMonths,
    total_payments: payments.length,
    on_time_rate: onTime.length / payments.length,
    accounts: lines,
    on_time_streak_months: onTimeMonths,
  }
}

// ---------------------------------------------------------------- PDF
/** A tiny, valid one-page PDF (Helvetica text only) with offsets computed for a correct xref. */
export function buildMinimalPdf(lines: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1')
  const text = lines.map((line, i) => `${i === 0 ? '' : '0 -22 Td '}(${esc(line)}) Tj`).join('\n')
  const content = `BT /F1 14 Tf 56 740 Td\n${text}\nET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Uint8Array.from(out, (c) => c.charCodeAt(0))
}

/** Mock of `GET /reports/landlord/{id}/pdf` (binary), used by `lib/download.ts` in mock mode. */
export function mockReportPdf(id: string): Blob {
  const user = requirePlus()
  const report = ownReport(user.id, id)
  const s = report.snapshot
  const bytes = buildMinimalPdf([
    'Landlord Credit Progress Report',
    `Tenant applicant: ${s.full_name}`,
    `Verification ID: ${s.verification_id}`,
    `Months of on-time payments: ${s.months_on_time}`,
    `Payment reliability: ${Math.round(s.on_time_rate * 100)}% on time`,
    'Simulated bureau reporting - partner integration ready.',
  ])
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' })
}

// ---------------------------------------------------------------- routes
export const routes: MockRoute[] = [
  ['GET', /^\/reports\/landlord$/, () => {
    const user = currentUser()
    const reports = state()
      .reports.filter((r) => r.user_id === user.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
    return { reports: reports.map(toOut) }
  }],
  ['POST', /^\/reports\/landlord$/, ({ body }) => {
    const user = requirePlus()
    const days = (body as { expires_in_days?: number } | undefined)?.expires_in_days ?? 30
    if (days !== 7 && days !== 30) fail(422, 'VALIDATION_ERROR', 'expires_in_days must be 7 or 30')
    const now = new Date()
    const report: StoredReport = {
      id: newId(),
      user_id: user.id,
      verify_token: newToken(),
      created_at: now.toISOString(),
      expires_at: new Date(now.getTime() + days * DAY_MS).toISOString(),
      revoked_at: null,
      snapshot: buildSnapshot(user.name, now),
    }
    state().reports.push(report)
    saveDb()
    return toOut(report)
  }],
  ['DELETE', /^\/reports\/landlord\/([^/]+)$/, ({ params }) => {
    const report = ownReport(currentUser().id, params[0])
    report.revoked_at ??= new Date().toISOString()
    saveDb()
    return undefined
  }],
  ['GET', /^\/reports\/verify\/([^/]+)$/, ({ params }): ReportVerifyResponse => {
    const report = state().reports.find((r) => r.verify_token === params[0])
    if (!report) fail(404, 'REPORT_NOT_FOUND', 'Report not found')
    const status = statusOf(report)
    return {
      status: status === 'ACTIVE' ? 'VALID' : status,
      verification_id: report.snapshot.verification_id,
      expires_at: report.expires_at,
      snapshot: status === 'ACTIVE' ? report.snapshot : null,
    }
  }],
]
