import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ModuleSection } from '@/components/learn/ModuleSection'
import { ErrorPanel, HubSkeleton } from '@/components/learn/Skeletons'
import { Button } from '@/components/ui/button'
import { GuidedLessons } from '@/components/rich-lessons/GuidedLessons'
import { lessonCount, nextLesson, useLessons } from '@/hooks/useLessons'

export function LearnPage() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useLessons()
  const total = lessonCount(data)
  const next = nextLesson(data)
  const completed = data?.completed ?? 0
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0

  return (
    <div>
      <h1 className="text-3xl font-semibold md:text-4xl">{t('learnPage.title')}</h1>
      <p className="mb-8 mt-2 text-muted-foreground">{t('learnPage.subtitle')}</p>

      {isPending ? (
        <HubSkeleton />
      ) : isError ? (
        <ErrorPanel message={t('learnPage.error')} retryLabel={t('learnPage.retry')} onRetry={() => void refetch()} />
      ) : total === 0 ? (
        <p className="text-sm text-muted-foreground">{t('learnPage.empty')}</p>
      ) : (
        <>
          <section aria-labelledby="learn-progress" className="rounded-lg border bg-card p-5">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <h2 id="learn-progress" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t('learnPage.progress.label')}
                </h2>
                <p className="tabular mt-1 font-display text-lg font-semibold">
                  {t('learnPage.progress.summary', { completed, total })}
                </p>
              </div>
              {next ? (
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <p className="text-sm text-muted-foreground">
                    {completed > 0 ? t('learnPage.continue.resume') : t('learnPage.continue.start')}
                  </p>
                  <Button asChild className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-start">
                    <Link to={`/learn/${next.slug}`}>
                      <span>
                        <span className="sr-only">{t('learnPage.continue.action')}: </span>
                        {t(next.title_key)}
                      </span>
                      <ArrowRight aria-hidden className="rtl:rotate-180" />
                    </Link>
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t('learnPage.continue.done')}</p>
              )}
            </div>
            <div
              role="progressbar"
              aria-label={t('learnPage.progress.label')}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={completed}
              className="mt-4 h-2 overflow-hidden rounded-sm bg-muted"
            >
              <div className="h-full bg-success" style={{ inlineSize: `${percent}%` }} />
            </div>
          </section>

          {data.modules.map((module) => (
            <ModuleSection key={module.module} module={module} />
          ))}
        </>
      )}

      <GuidedLessons />
    </div>
  )
}
