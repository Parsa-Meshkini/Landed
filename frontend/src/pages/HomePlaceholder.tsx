import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { Button } from '@/components/ui/button'

// Temporary scaffold page. Replaced by the real landing page in P-1.1.
export function HomePlaceholder() {
  const { t } = useTranslation()

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-accent">{t('app.name')}</p>
        <LanguageSwitcher />
      </div>
      <h1 className="text-4xl font-semibold sm:text-5xl">{t('app.tagline')}</h1>
      <p className="text-muted-foreground">{t('app.description')}</p>
      <div>
        <Button>{t('common.getStarted')}</Button>
      </div>
    </main>
  )
}
