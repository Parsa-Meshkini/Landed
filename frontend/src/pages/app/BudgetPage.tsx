import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { BudgetError, BudgetSkeleton, Section } from '@/components/budget/BudgetParts'
import { CreditUtilization } from '@/components/budget/CreditUtilization'
import { EntriesTable } from '@/components/budget/EntriesTable'
import { EntryForm } from '@/components/budget/EntryForm'
import { ExpenseDonut } from '@/components/budget/ExpenseDonut'
import { MonthNav } from '@/components/budget/MonthNav'
import { RunwayCard } from '@/components/budget/RunwayCard'
import { SummaryStrip } from '@/components/budget/SummaryStrip'
import { MONTH_RE, currentMonth, summarize } from '@/components/budget/budget-utils'
import { useUndoableDelete } from '@/components/budget/useUndoableDelete'
import { useBudget } from '@/hooks/useBudget'

export function BudgetPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const requested = params.get('month')
  const month = requested && MONTH_RE.test(requested) ? requested : currentMonth()
  const { data, isPending, isError, refetch } = useBudget(month)
  const del = useUndoableDelete(month)

  // The entry waiting out its undo window is hidden from every view, totals and chart included.
  const view = useMemo(
    () => (data && del.pending ? summarize(month, data.entries.filter((e) => e.id !== del.pending?.id)) : data),
    [data, del.pending, month],
  )

  const setMonth = (next: string) => setParams({ month: next })

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold md:text-4xl">{t('budgetPage.title')}</h1>
          <p className="mt-2 text-muted-foreground">{t('budgetPage.subtitle')}</p>
        </div>
        <MonthNav month={month} onChange={setMonth} />
      </div>

      {isPending ? (
        <BudgetSkeleton />
      ) : isError || !view ? (
        <BudgetError onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-6">
          <SummaryStrip summary={view} />
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="space-y-6">
              <Section id="budget-entries" title={t('budgetPage.entries.title')}>
                <EntriesTable
                  entries={view.entries}
                  pending={del.pending}
                  onDelete={del.start}
                  onUndo={del.undo}
                  deleteFailed={del.error}
                />
              </Section>
              <Section id="budget-add" title={t('budgetPage.form.title')}>
                <EntryForm month={month} />
              </Section>
            </div>
            <div className="space-y-6">
              <Section id="budget-chart" title={t('budgetPage.chart.title')}>
                <ExpenseDonut summary={view} />
              </Section>
              <Section id="budget-runway" title={t('budgetPage.runway.title')}>
                <RunwayCard summary={view} />
              </Section>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6">
        <Section id="budget-credit" title={t('budgetPage.credit.title')}>
          <p className="-mt-2 mb-4 text-sm text-muted-foreground">{t('budgetPage.credit.subtitle')}</p>
          <CreditUtilization />
        </Section>
      </div>
    </div>
  )
}
