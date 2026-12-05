import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { lessonCount, nextLesson, useLessons } from '@/hooks/useLessons'
import { Block, BlockError, BlockSkeleton } from './BlockParts'
import { humanizeSlug } from './humanize'

export function LessonBlock() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useLessons()
  const lesson = nextLesson(data)

  return (
    <Block id="dash-lesson" title={t('shell.dashboard.lesson.title')}>
      {isPending ? (
        <BlockSkeleton label={t('shell.dashboard.loading')} />
      ) : isError ? (
        <BlockError onRetry={() => void refetch()} />
      ) : !lesson ? (
        <p className="text-sm text-muted-foreground">
          {lessonCount(data) === 0 ? t('shell.dashboard.lesson.empty') : t('shell.dashboard.lesson.done')}
        </p>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="font-display text-lg font-semibold">
              {t(lesson.title_key, { defaultValue: humanizeSlug(lesson.slug) })}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('shell.dashboard.lesson.readTime', { count: lesson.read_minutes })}
            </p>
          </div>
          <Link
            to={`/learn/${lesson.slug}`}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            {t('shell.dashboard.lesson.start')}
            <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
          </Link>
        </div>
      )}
    </Block>
  )
}
