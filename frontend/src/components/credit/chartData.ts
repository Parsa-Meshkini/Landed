import type { ReadinessTier, TrajectoryPoint } from '@/types/models'

export interface ChartRow {
  index: number
  period: string
  tier: ReadinessTier
  projected: boolean
  range: [number, number] | null
  /** Band and midline for logged months (null for projected months). */
  actualBand: [number, number] | null
  actualMid: number | null
  /** Band and midline for projected months; the last logged month is repeated so the lines join. */
  projectedBand: [number, number] | null
  projectedMid: number | null
}

const mid = (r: [number, number]) => (r[0] + r[1]) / 2

export function buildChartRows(points: TrajectoryPoint[]): ChartRow[] {
  const lastActual = points.reduce((acc, p, i) => (p.projected ? acc : i), -1)
  return points.map((p, i) => {
    const range = p.score_range ? ([p.score_range[0], p.score_range[1]] as [number, number]) : null
    const joinsProjection = i === lastActual && points.some((q) => q.projected)
    return {
      index: p.month_index,
      period: p.period_month,
      tier: p.tier,
      projected: p.projected,
      range,
      actualBand: !p.projected ? range : null,
      actualMid: !p.projected && range ? mid(range) : null,
      projectedBand: p.projected || joinsProjection ? range : null,
      projectedMid: (p.projected || joinsProjection) && range ? mid(range) : null,
    }
  })
}

