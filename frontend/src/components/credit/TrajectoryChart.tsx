import { useTranslation } from 'react-i18next'
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { isRtl } from '@/lib/i18n'
import type { ReadinessTier, TrajectoryPoint } from '@/types/models'
import { buildChartRows, type ChartRow } from './chartData'
import { formatNumber, formatRange } from './format'

interface TipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: ChartRow }>
}

export function TrajectoryChart({ points }: { points: TrajectoryPoint[] }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const rtl = isRtl(locale)
  const rows = buildChartRows(points)
  const scored = rows.flatMap((r) => (r.range ? [r.range] : []))

  if (points.length === 0 || scored.length === 0) {
    return <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">{t('creditPage.trajectory.empty')}</p>
  }

  const lo = Math.max(300, Math.floor((Math.min(...scored.map((r) => r[0])) - 25) / 50) * 50)
  const hi = Math.min(900, Math.ceil((Math.max(...scored.map((r) => r[1])) + 25) / 50) * 50)
  const lastLogged = [...rows].reverse().find((r) => !r.projected) ?? rows[0]
  const last = rows[rows.length - 1]
  const tierName = (tier: ReadinessTier) => t(`creditPage.readiness.tier.${tier}`)
  const summary = t('creditPage.trajectory.summary', {
    tier: `${tierName(lastLogged.tier)} (${formatRange(lastLogged.range, locale) ?? t('creditPage.trajectory.noRange')})`,
    projected: `${tierName(last.tier)} (${formatRange(last.range, locale) ?? t('creditPage.trajectory.noRange')})`,
  })

  const renderTip = ({ active, payload }: TipProps) => {
    const row = payload?.[0]?.payload
    if (!active || !row) return null
    return (
      <div className="rounded-md border bg-card px-3 py-2 text-xs" dir={rtl ? 'rtl' : 'ltr'}>
        <p className="font-medium">
          {t('creditPage.trajectory.tooltipMonth', { index: formatNumber(row.index, locale) })} ·{' '}
          {row.projected ? t('creditPage.trajectory.kindProjected') : t('creditPage.trajectory.kindActual')}
        </p>
        <p>{tierName(row.tier)}</p>
        <p className="tabular text-muted-foreground">{formatRange(row.range, locale) ?? t('creditPage.trajectory.noRange')}</p>
      </div>
    )
  }

  return (
    <figure className="space-y-3">
      <div role="img" aria-label={summary} className="h-64 w-full sm:h-72" data-testid="credit-chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
            <XAxis
              dataKey="index"
              type="number"
              domain={[0, 'dataMax']}
              reversed={rtl}
              allowDecimals={false}
              tickFormatter={(v: number) => formatNumber(v, locale)}
              tick={{ fontSize: 12, fill: 'var(--color-slate)' }}
              stroke="var(--color-sand)"
              tickMargin={6}
            />
            <YAxis
              domain={[lo, hi]}
              orientation={rtl ? 'right' : 'left'}
              width={44}
              allowDecimals={false}
              tickFormatter={(v: number) => formatNumber(v, locale)}
              tick={{ fontSize: 12, fill: 'var(--color-slate)' }}
              stroke="var(--color-sand)"
            />
            <Tooltip content={(props) => renderTip(props as TipProps)} cursor={{ stroke: 'var(--color-sand)' }} isAnimationActive={false} />
            <Area
              dataKey="actualBand"
              stroke="none"
              fill="var(--color-navy-2)"
              fillOpacity={0.18}
              connectNulls={false}
              isAnimationActive={false}
              legendType="none"
            />
            <Area
              dataKey="projectedBand"
              stroke="none"
              fill="var(--color-navy-2)"
              fillOpacity={0.07}
              connectNulls={false}
              isAnimationActive={false}
              legendType="none"
            />
            <Line
              dataKey="actualMid"
              stroke="var(--color-navy)"
              strokeWidth={2.5}
              dot={{ r: 3, fill: 'var(--color-navy)', stroke: 'var(--color-navy)' }}
              connectNulls={false}
              isAnimationActive={false}
              legendType="none"
            />
            <Line
              dataKey="projectedMid"
              stroke="var(--color-navy-3)"
              strokeWidth={2}
              strokeDasharray="6 5"
              strokeOpacity={0.7}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
              legendType="none"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <figcaption className="space-y-2">
        <p className="text-center text-xs text-muted-foreground">
          {t('creditPage.trajectory.caption')} · {t('creditPage.trajectory.yAxis')}
        </p>
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-muted-foreground" aria-hidden>
          <li className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-6 bg-navy" />
            {t('creditPage.trajectory.legendActual')}
          </li>
          <li className="flex items-center gap-2">
            <span className="inline-block w-6 border-t-2 border-dashed border-navy-3 opacity-70" />
            {t('creditPage.trajectory.legendProjected')}
          </li>
          <li className="flex items-center gap-2">
            <span className="inline-block h-3 w-6 bg-navy-2/20" />
            {t('creditPage.trajectory.legendBand')}
          </li>
        </ul>
      </figcaption>

      {/* A table ignores width:1px, so a bare sr-only table can widen the page on small phones. */}
      <div className="sr-only">
        <table>
          <caption>{t('creditPage.trajectory.tableCaption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('creditPage.trajectory.colMonth')}</th>
              <th scope="col">{t('creditPage.trajectory.colKind')}</th>
              <th scope="col">{t('creditPage.trajectory.colTier')}</th>
              <th scope="col">{t('creditPage.trajectory.colRange')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.index}>
                <td>{formatNumber(r.index, locale)}</td>
                <td>{r.projected ? t('creditPage.trajectory.kindProjected') : t('creditPage.trajectory.kindActual')}</td>
                <td>{tierName(r.tier)}</td>
                <td>{formatRange(r.range, locale) ?? t('creditPage.trajectory.noRange')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
