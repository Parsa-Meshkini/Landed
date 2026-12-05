import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ReportSnapshot } from '@/types/models'
import { useFormat } from './useFormat'

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular mt-0.5 font-display text-lg font-semibold">{value}</dd>
    </div>
  )
}

interface SnapshotSummaryProps {
  snapshot: ReportSnapshot
  /** `compact` is the four headline figures; `full` adds streak, total payments and account lines. */
  variant?: 'compact' | 'full'
  className?: string
}

export function SnapshotSummary({ snapshot, variant = 'compact', className }: SnapshotSummaryProps) {
  const { t } = useTranslation()
  const f = useFormat()
  const full = variant === 'full'

  return (
    <div className={cn('space-y-5', className)}>
      <dl className={cn('grid grid-cols-2 gap-x-4 gap-y-4', full ? 'sm:grid-cols-3' : 'sm:grid-cols-4')}>
        <Fact label={t('reportsPage.facts.readiness')} value={t(`reportsPage.tier.${snapshot.readiness_tier}`)} />
        <Fact label={t('reportsPage.facts.monthsOnTime')} value={f.number(snapshot.months_on_time)} />
        <Fact label={t('reportsPage.facts.onTimeRate')} value={f.percent(snapshot.on_time_rate)} />
        {full ? (
          <>
            <Fact label={t('reportsPage.facts.streak')} value={f.number(snapshot.on_time_streak_months)} />
            <Fact label={t('reportsPage.facts.totalPayments')} value={f.number(snapshot.total_payments)} />
          </>
        ) : (
          <Fact label={t('reportsPage.facts.accounts')} value={f.number(snapshot.accounts.length)} />
        )}
      </dl>

      {full && (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <caption className="pb-2 text-start text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t('reportsPage.accounts.title')}
            </caption>
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th scope="col" className="py-2 pe-3 text-start font-medium">{t('reportsPage.accounts.account')}</th>
                <th scope="col" className="py-2 pe-3 text-start font-medium">{t('reportsPage.accounts.provider')}</th>
                <th scope="col" className="py-2 pe-3 text-end font-medium">{t('reportsPage.accounts.reported')}</th>
                <th scope="col" className="py-2 text-end font-medium">{t('reportsPage.accounts.onTime')}</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.accounts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 text-muted-foreground">{t('reportsPage.accounts.none')}</td>
                </tr>
              ) : (
                snapshot.accounts.map((line, i) => (
                  <tr key={`${line.type}-${i}`} className="border-b last:border-b-0">
                    <td className="py-2.5 pe-3">{t(`reportsPage.accountType.${line.type}`)}</td>
                    <td className="py-2.5 pe-3">{line.provider_name}</td>
                    <td className="tabular py-2.5 pe-3 text-end">{f.number(line.months_reported)}</td>
                    <td className="tabular py-2.5 text-end">{f.number(line.months_on_time)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
