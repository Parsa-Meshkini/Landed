import { Check, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import type { LessonModule, LessonSummary } from '@/types/models'
import { readRange } from './readTime'

const QUIZ_TOTAL = 3

function LessonRow({ lesson }: { lesson: LessonSummary }) {
  const { t } = useTranslation()
  const { from, to } = readRange(lesson.read_minutes)
  const score = lesson.quiz_score
  return (
    <li>
      <Link
        to={`/learn/${lesson.slug}`}
        className="flex min-h-11 items-center gap-4 px-4 py-3 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-semibold">{t(lesson.title_key)}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{t(lesson.summary_key)}</span>
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
            <span className="tabular">{t('learnPage.lesson.readTime', { from, to })}</span>
            {lesson.completed ? (
              <Badge variant="success" className="gap-1">
                <Check aria-hidden className="size-3.5" />
                {t('learnPage.lesson.completed')}
              </Badge>
            ) : (
              <Badge variant="neutral">
                {score === null || score === undefined
                  ? t('learnPage.lesson.notStarted')
                  : t('learnPage.lesson.inProgress')}
              </Badge>
            )}
            {score !== null && score !== undefined && (
              <span className="tabular">{t('learnPage.lesson.bestScore', { score, total: QUIZ_TOTAL })}</span>
            )}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
      </Link>
    </li>
  )
}

export function ModuleSection({ module }: { module: LessonModule }) {
  const { t } = useTranslation()
  const done = module.lessons.filter((l) => l.completed).length
  const headingId = `learn-module-${module.module}`
  return (
    <section aria-labelledby={headingId} className="mt-10">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {t('learnPage.module.label', { number: module.module })}
        <span className="tabular ms-3 normal-case tracking-normal">
          {t('learnPage.module.summary', { completed: done, total: module.lessons.length })}
        </span>
      </p>
      <h2 id={headingId} className="mb-3 mt-1 text-xl font-semibold md:text-2xl">
        {t(module.title_key)}
      </h2>
      <ul className="divide-y rounded-lg border bg-card">
        {module.lessons.map((lesson) => (
          <LessonRow key={lesson.id} lesson={lesson} />
        ))}
      </ul>
    </section>
  )
}
