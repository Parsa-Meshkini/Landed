import { useTranslation } from 'react-i18next'

export function ChecklistSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" className="min-h-[28rem] space-y-4 motion-safe:animate-pulse">
      <span className="sr-only">{t('checklistPage.loading')}</span>
      <div className="h-10 w-24 rounded-sm bg-muted" />
      <div className="h-1.5 w-full rounded-sm bg-muted" />
      <div className="space-y-3 pt-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-16 rounded-sm bg-muted" />
        ))}
      </div>
    </div>
  )
}
