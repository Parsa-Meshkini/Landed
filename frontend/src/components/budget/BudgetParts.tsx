import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function Section({ id, title, children, aside }: { id: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-lg border bg-card p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 id={id} className="font-display text-lg font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function BudgetSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" className="space-y-6 motion-safe:animate-pulse">
      <span className="sr-only">{t('budgetPage.loading')}</span>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-lg bg-muted" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="h-96 rounded-lg bg-muted" />
        <div className="h-96 rounded-lg bg-muted" />
      </div>
    </div>
  )
}

export function BudgetError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex min-h-40 flex-col items-start justify-center gap-3 rounded-lg border bg-card p-6">
      <p className="text-sm">{t('budgetPage.error')}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t('budgetPage.retry')}
      </Button>
    </div>
  )
}
