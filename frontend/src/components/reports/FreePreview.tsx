import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { ReportSnapshot } from '@/types/models'
import { SnapshotSummary } from './SnapshotSummary'

const SAMPLE: ReportSnapshot = {
  full_name: 'Sample Newcomer',
  generated_at: '2026-01-15T12:00:00Z',
  verification_id: 'LND-SAMP-LE00',
  readiness_tier: 'BUILDING',
  months_on_time: 4,
  total_payments: 8,
  on_time_rate: 1,
  on_time_streak_months: 4,
  accounts: [
    { type: 'PHONE_BILL', provider_name: '', months_reported: 4, months_on_time: 4 },
    { type: 'SECURED_LINE', provider_name: '', months_reported: 4, months_on_time: 4 },
  ],
}

/** What a Free user sees: what the report is, a clearly labelled sample, and the upgrade path. */
export function FreePreview() {
  const { t } = useTranslation()
  const sample: ReportSnapshot = {
    ...SAMPLE,
    full_name: t('reportsPage.free.sampleName'),
    accounts: SAMPLE.accounts.map((account, i) => ({
      ...account,
      provider_name: t(`reportsPage.free.sampleProviders.${i === 0 ? 'mobile' : 'creditBuilder'}`),
    })),
  }
  return (
    <section aria-labelledby="reports-free" data-testid="reports-free" className="space-y-6">
      <div>
        <h2 id="reports-free" className="text-xl font-semibold">{t('reportsPage.free.title')}</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">{t('reportsPage.free.body')}</p>
        <ul className="mt-3 list-disc space-y-1 ps-5 text-sm">
          <li>{t('reportsPage.free.pointPdf')}</li>
          <li>{t('reportsPage.free.pointLink')}</li>
          <li>{t('reportsPage.free.pointRevoke')}</li>
        </ul>
      </div>

      <div className="rounded-lg border border-dashed bg-card p-5 sm:p-6" data-testid="reports-sample">
        <p className="mb-4 inline-block rounded-sm border px-2 py-0.5 text-xs font-medium uppercase tracking-wider">
          {t('reportsPage.free.sampleLabel')}
        </p>
        <p className="font-display text-lg font-semibold">{t('reportsPage.free.sampleName')}</p>
        <p className="mb-4 text-xs text-muted-foreground">{t('reportsPage.free.sampleNote')}</p>
        <SnapshotSummary snapshot={sample} variant="full" />
      </div>

      <Button asChild>
        <Link to="/settings">{t('reportsPage.free.upgrade')}</Link>
      </Button>
    </section>
  )
}
