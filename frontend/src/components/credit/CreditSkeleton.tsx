import { useTranslation } from 'react-i18next'

/** Same section structure as the loaded page so nothing jumps when data arrives. */
export function CreditSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" className="motion-safe:animate-pulse">
      <span className="sr-only">{t('creditPage.loading')}</span>
      <div className="mb-8 h-12 rounded-lg bg-muted" />
      <div className="space-y-6 border-t py-7">
        <div className="h-8 w-40 rounded-sm bg-muted" />
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-6 rounded-sm bg-muted" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded-sm bg-muted" />
          ))}
        </div>
      </div>
      <div className="border-t py-7">
        <div className="h-64 rounded-lg bg-muted sm:h-72" />
      </div>
      <div className="border-t py-7">
        <div className="h-56 rounded-lg bg-muted" />
      </div>
    </div>
  )
}
