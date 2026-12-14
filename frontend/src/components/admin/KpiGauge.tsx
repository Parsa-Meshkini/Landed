import { useTranslation } from 'react-i18next'
import type { KpiMetric } from '@/types/models'

function formatKpi(value: number, unit: KpiMetric['unit'], locale: string) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)
  return unit === 'percent' ? `${number}%` : number
}

/** One Year-1 KPI: big value, target, and an accessible meter (value text, not colour alone). */
export function KpiGauge({ metric }: { metric: KpiMetric }) {
  const { t, i18n } = useTranslation()
  const label = t(`adminPage.kpis.${metric.key}`)
  const value = formatKpi(metric.value, metric.unit, i18n.language)
  const target = formatKpi(metric.target, metric.unit, i18n.language)
  const percent = Math.round(metric.progress_percent)
  const met = metric.progress_percent >= 100

  return (
    <li className="rounded-lg border bg-card p-5">
      <h3 className="text-sm font-medium text-muted-foreground">{label}</h3>
      {metric.key === 'active_partners' ? (
        <p className="mt-1 text-xs text-muted-foreground">{t('adminPage.kpis.active_partners_hint')}</p>
      ) : null}
      <p className="tabular mt-2 font-display text-4xl font-semibold">{value}</p>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={metric.target}
        aria-valuenow={Math.min(metric.value, metric.target)}
        aria-valuetext={t('adminPage.kpis.progress', { value, target, percent })}
        className="mt-4 h-2 w-full overflow-hidden rounded-sm bg-muted"
      >
        <div
          className={met ? 'h-full bg-success' : 'h-full bg-secondary'}
          style={{ width: `${Math.min(100, metric.progress_percent)}%` }}
        />
      </div>
      <p className="tabular mt-2 flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>{t('adminPage.kpis.target', { target })}</span>
        <span className={met ? 'font-medium text-success' : undefined}>
          {met ? t('adminPage.kpis.met') : `${percent}%`}
        </span>
      </p>
    </li>
  )
}
