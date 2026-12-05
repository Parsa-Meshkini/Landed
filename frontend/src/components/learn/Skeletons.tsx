import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function HubSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" className="space-y-8 motion-safe:animate-pulse">
      <span className="sr-only">{t('learnPage.loading')}</span>
      <div className="h-16 rounded-lg bg-muted" />
      {[0, 1].map((m) => (
        <div key={m} className="space-y-3">
          <div className="h-7 w-1/3 rounded-sm bg-muted" />
          <div className="h-24 rounded-lg bg-muted" />
          <div className="h-24 rounded-lg bg-muted" />
        </div>
      ))}
    </div>
  )
}

export function LessonSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" className="space-y-4 motion-safe:animate-pulse">
      <span className="sr-only">{t('learnPage.loading')}</span>
      <div className="h-9 w-2/3 rounded-sm bg-muted" />
      <div className="h-4 w-1/4 rounded-sm bg-muted" />
      <div className="h-4 w-full max-w-prose rounded-sm bg-muted" />
      <div className="h-4 w-full max-w-prose rounded-sm bg-muted" />
      <div className="h-4 w-4/5 max-w-prose rounded-sm bg-muted" />
      <div className="h-56 rounded-lg bg-muted" />
    </div>
  )
}

export function ErrorPanel({ message, onRetry, retryLabel }: { message: string; onRetry: () => void; retryLabel: string }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border bg-card p-5">
      <p className="text-sm">{message}</p>
      <Button variant="outline" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  )
}
