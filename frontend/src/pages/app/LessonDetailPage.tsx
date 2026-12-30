import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { LessonBody } from '@/components/learn/LessonBody'
import { ListenButton } from '@/components/learn/ListenButton'
import { Quiz } from '@/components/learn/Quiz'
import { readRange } from '@/components/learn/readTime'
import { ShareLesson } from '@/components/learn/ShareLesson'
import { ErrorPanel, LessonSkeleton } from '@/components/learn/Skeletons'
import { Badge } from '@/components/ui/badge'
import { lessonAfter, useLesson, useLessons } from '@/hooks/useLessons'
import { ApiError } from '@/lib/api-client'

export function LessonDetailPage() {
  const { t, i18n } = useTranslation()
  const { slug } = useParams()
  const lesson = useLesson(slug)
  const list = useLessons()

  const backLink = (
    <Link
      to="/learn"
      className="mb-6 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent underline-offset-4 hover:underline"
    >
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t('learnPage.detail.back')}
    </Link>
  )

  if (lesson.isPending) {
    return (
      <div>
        {backLink}
        <LessonSkeleton />
      </div>
    )
  }

  if (lesson.isError) {
    const notFound = lesson.error instanceof ApiError && lesson.error.status === 404
    return (
      <div>
        {backLink}
        {notFound ? (
          <div role="alert">
            <h1 className="text-3xl font-semibold md:text-4xl">{t('learnPage.detail.notFoundTitle')}</h1>
            <p className="mt-2 text-muted-foreground">{t('learnPage.detail.notFoundBody')}</p>
          </div>
        ) : (
          <ErrorPanel
            message={t('learnPage.detail.error')}
            retryLabel={t('learnPage.retry')}
            onRetry={() => void lesson.refetch()}
          />
        )}
      </div>
    )
  }

  const data = lesson.data
  const { from, to } = readRange(data.read_minutes)
  const moduleTitle = list.data?.modules.find((m) => m.module === data.module)?.title_key

  return (
    <article>
      {backLink}
      {moduleTitle && (
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t('learnPage.detail.moduleLine', { number: data.module, title: t(moduleTitle) })}
        </p>
      )}
      <h1 className="mt-1 text-3xl font-semibold md:text-4xl">{t(data.title_key)}</h1>
      <p className="mb-8 mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span className="tabular">{t('learnPage.lesson.readTime', { from, to })}</span>
        {data.completed && <Badge variant="success">{t('learnPage.lesson.completed')}</Badge>}
      </p>
      <ListenButton key={t(data.content_key)} text={t(data.content_key)} lang={i18n.resolvedLanguage ?? 'en'} />
      <LessonBody text={t(data.content_key)} />
      <Quiz key={data.slug} lesson={data} next={lessonAfter(list.data, data.slug)} />
      <ShareLesson title={t(data.title_key)} summary={t(data.summary_key)} />
    </article>
  )
}
