import { useTranslation } from 'react-i18next'
import type { BudgetSummary } from '@/types/models'
import { formatCents, formatPercent } from './budget-utils'

export function SummaryStrip({ summary }: { summary: BudgetSummary }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const items = [
    { key: 'income', value: formatCents(summary.income_cents, locale), tone: '' },
    { key: 'expenses', value: formatCents(summary.expense_cents, locale), tone: '' },
    { key: 'net', value: formatCents(summary.net_cents, locale), tone: summary.net_cents < 0 ? 'text-destructive' : summary.net_cents > 0 ? 'text-success' : '' },
    {
      key: 'savingsRate',
      value: summary.income_cents > 0 ? formatPercent(summary.savings_rate, locale, 0) : '—',
      tone: '',
    },
  ]
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4" data-testid="summary-strip">
      {items.map((item) => (
        <div key={item.key} className="bg-card p-3 sm:p-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t(`budgetPage.summary.${item.key}`)}</dt>
          <dd className={`tabular mt-1 font-display text-lg font-semibold [overflow-wrap:anywhere] sm:text-2xl ${item.tone}`} data-testid={`summary-${item.key}`}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
