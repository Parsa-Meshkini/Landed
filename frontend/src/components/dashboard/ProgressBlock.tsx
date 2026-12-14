import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { nextIncompleteItem, useChecklist } from '@/hooks/useChecklist'
import { Block, BlockError, BlockSkeleton } from './BlockParts'
import { humanizeSlug } from './humanize'

export function ProgressBlock() {
  const { t, i18n } = useTranslation()
  const { data, isPending, isError, refetch } = useChecklist()
  const heading = t('shell.dashboard.progress.title')
  const next = nextIncompleteItem(data)

  return (
    <Block id="dash-progress" title={heading}>
      {isPending ? (
        <BlockSkeleton label={t('shell.dashboard.loading')} />
      ) : isError ? (
        <BlockError onRetry={() => void refetch()} />
      ) : data.milestones.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('shell.dashboard.progress.empty')}</p>
      ) : (
        <div className="space-y-5">
          <div>
            <p className="font-display text-4xl font-semibold">
              {new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent' }).format(data.overall_percent / 100)}
            </p>
            <div
              role="progressbar"
              aria-label={heading}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={data.overall_percent}
              className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-muted"
            >
              <div className="h-full bg-secondary" style={{ width: `${data.overall_percent}%` }} />
            </div>
          </div>
          {next ? (
            <div>
              <p className="text-sm text-muted-foreground">{t('shell.dashboard.progress.next')}</p>
              <p className="mt-1 font-display text-lg font-semibold">
                {t(next.title_key, { defaultValue: humanizeSlug(next.slug) })}
              </p>
              <p className="text-sm text-muted-foreground">
                {t('shell.dashboard.minutes', { count: next.est_minutes })}
              </p>
            </div>
          ) : (
            <p className="text-sm font-medium text-success">{t('shell.dashboard.progress.done')}</p>
          )}
          <Link
            to="/checklist"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            {t('shell.dashboard.progress.open')}
            <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
          </Link>
        </div>
      )}
    </Block>
  )
}
