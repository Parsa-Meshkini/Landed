import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function PreviewBanner() {
  const { t } = useTranslation()
  return (
    <aside
      aria-labelledby="credit-preview-title"
      data-testid="credit-preview-banner"
      className="flex flex-col gap-4 rounded-lg border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{t('creditPage.preview.badge')}</Badge>
          <h2 id="credit-preview-title" className="font-display text-lg font-semibold">
            {t('creditPage.preview.title')}
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">{t('creditPage.preview.body')}</p>
        <p className="text-sm text-muted-foreground">{t('creditPage.preview.campus')}</p>
      </div>
      <Button asChild className="shrink-0">
        <Link to="/settings">{t('creditPage.preview.cta')}</Link>
      </Button>
    </aside>
  )
}

export function LockedTools() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4 rounded-lg border border-dashed p-5" data-testid="credit-locked">
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
        {t('creditPage.preview.locked')}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" disabled>
          {t('creditPage.accounts.addPhone')}
        </Button>
        <Button variant="outline" disabled>
          {t('creditPage.accounts.addSecured')}
        </Button>
      </div>
      <Link to="/settings" className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline-offset-4 hover:underline">
        {t('creditPage.preview.cta')}
      </Link>
    </div>
  )
}
