import { Check, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { readRichProgress } from '@/hooks/useRichLessonProgress'
import { QUIZ_LENGTH, richLessons } from '@/lib/rich-lessons'

/** "Guided lessons" list for the Learn hub. Hidden when no valid guided lesson is loaded. */
export function GuidedLessons() {
  const { t } = useTranslation()
  if (richLessons.length === 0) return null
  const progress = readRichProgress()
  return (
    <section aria-labelledby="guided-lessons" className="mt-10">
      <h2 id="guided-lessons" className="text-xl font-semibold md:text-2xl">{t('richLesson.hubTitle')}</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">{t('richLesson.hubSubtitle')}</p>
      <ul className="divide-y rounded-lg border bg-card">
        {richLessons.map((l) => {
          const p = progress[l.slug]
          const best = p?.bestScore ?? null
          return (
            <li key={l.slug}>
              <Link
                to={`/learn/guide/${l.slug}`}
                className="flex min-h-11 items-center gap-4 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-base font-semibold">{l.title}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{l.summary}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
                    <span className="tabular">{t('richLesson.readTime', { count: l.readMinutes })}</span>
                    {p?.completed ? (
                      <Badge variant="success" className="gap-1">
                        <Check aria-hidden className="size-3.5" />
                        {t('richLesson.hubCompleted')}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">{best === null ? t('richLesson.hubNotStarted') : t('richLesson.hubInProgress')}</Badge>
                    )}
                    {best !== null ? <span className="tabular">{t('richLesson.best', { score: best, total: QUIZ_LENGTH })}</span> : null}
                  </span>
                </span>
                <span className="sr-only">{t('richLesson.hubOpen')}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
