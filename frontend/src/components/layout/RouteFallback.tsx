import { useTranslation } from 'react-i18next'

/** Shown while a lazily loaded route chunk downloads. */
export function RouteFallback() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" className="py-8 text-sm text-muted-foreground">
      {t('shell.dashboard.loading')}
    </div>
  )
}
