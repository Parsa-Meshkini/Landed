import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t py-7 first:border-t-0">
      <h2 id={id} className="mb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

export function BlockSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="min-h-28 space-y-3 motion-safe:animate-pulse">
      <span className="sr-only">{label}</span>
      <div className="h-6 w-2/3 rounded-sm bg-muted" />
      <div className="h-4 w-1/2 rounded-sm bg-muted" />
      <div className="h-2 w-full rounded-sm bg-muted" />
    </div>
  )
}

export function BlockError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex min-h-28 flex-col items-start justify-center gap-3">
      <p className="text-sm">{t('shell.dashboard.error')}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t('shell.dashboard.retry')}
      </Button>
    </div>
  )
}
