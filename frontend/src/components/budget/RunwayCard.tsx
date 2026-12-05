import { useTranslation } from 'react-i18next'
import type { BudgetSummary } from '@/types/models'
import { computeRunway, formatCents } from './budget-utils'

export function RunwayCard({ summary }: { summary: BudgetSummary }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const runway = computeRunway(summary)
  const months = runway.kind === 'ok' ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(runway.months) : null

  return (
    <div data-testid="runway">
      {runway.kind === 'ok' ? (
        <>
          <p className="tabular font-display text-3xl font-semibold" data-testid="runway-months">
            {t('budgetPage.runway.months', { months })}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('budgetPage.runway.detail', {
              savings: formatCents(runway.savingsCents, locale),
              expenses: formatCents(runway.livingCents, locale),
            })}
          </p>
          <p className="mt-3 text-sm">{t(runway.months >= 3 ? 'budgetPage.runway.good' : 'budgetPage.runway.low')}</p>
        </>
      ) : (
        <p className="text-sm" data-testid="runway-message">
          {t(`budgetPage.runway.${runway.kind}`)}
        </p>
      )}
      <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">{t('budgetPage.runway.formula')}</p>
    </div>
  )
}
