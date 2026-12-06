import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Cell, Pie, PieChart } from 'recharts'
import type { BudgetCategory, BudgetSummary } from '@/types/models'
import { formatCents, formatPercent } from './budget-utils'

/** Muted, distinct hues from the deck palette (navy, rust, forest, slate) plus earthy partners; all >= 3:1 on cream. */
const CATEGORY_COLORS: Record<BudgetCategory, string> = {
  RENT: '#1e3554',
  PHONE: '#4f6d8f',
  GROCERIES: '#1f6b55',
  TRANSIT: '#8a6a1f',
  UTILITIES: '#2a7280',
  TUITION_BOOKS: '#b7472a',
  EMERGENCY_FUND: '#5f6b2a',
  SAVINGS: '#7a4b32',
  OTHER: '#4a5568',
  INCOME: '#1f6b55',
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function ExpenseDonut({ summary }: { summary: BudgetSummary }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const rows = useMemo(() => summary.categories.filter((c) => c.entry_type === 'EXPENSE'), [summary.categories])
  const total = summary.expense_cents

  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-6 text-center" data-testid="chart-empty">
        <p className="font-medium">{t('budgetPage.chart.empty')}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t('budgetPage.chart.emptyHint')}</p>
      </div>
    )
  }

  const summaryText = t('budgetPage.chart.summary', {
    total: formatCents(total, locale),
    parts: rows
      .map((r) => `${t(`budgetPage.category.${r.category}`)} ${formatCents(r.total_cents, locale)} (${formatPercent(r.total_cents / total, locale)})`)
      .join(', '),
  })

  return (
    <div>
      <p className="sr-only" data-testid="chart-summary">{summaryText}</p>
      <div className="relative mx-auto size-[220px]" aria-hidden>
        <PieChart width={220} height={220}>
          <Pie
            data={rows.map((r) => ({ name: r.category, value: r.total_cents }))}
            dataKey="value"
            nameKey="name"
            innerRadius={72}
            outerRadius={104}
            paddingAngle={2}
            stroke="#fbfaf6"
            strokeWidth={2}
            isAnimationActive={!prefersReducedMotion()}
          >
            {rows.map((r) => (
              <Cell key={r.category} fill={CATEGORY_COLORS[r.category]} />
            ))}
          </Pie>
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs uppercase tracking-wider text-muted-foreground">{t('budgetPage.chart.total')}</span>
          <span className="tabular font-display text-xl font-semibold" data-testid="chart-total">
            {formatCents(total, locale)}
          </span>
        </div>
      </div>
      <ul className="mt-4 divide-y text-sm" aria-label={t('budgetPage.chart.legend')}>
        {rows.map((r) => (
          <li key={r.category} className="flex min-h-9 items-center gap-3 py-1.5" data-testid="legend-item">
            <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: CATEGORY_COLORS[r.category] }} />
            <span className="min-w-0 flex-1 hyphens-auto break-words">{t(`budgetPage.category.${r.category}`)}</span>
            <span className="tabular whitespace-nowrap">{formatCents(r.total_cents, locale)}</span>
            <span className="tabular w-12 text-end text-muted-foreground">{formatPercent(r.total_cents / total, locale)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
