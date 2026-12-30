import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ListenButton } from '@/components/learn/ListenButton'
import { ReferenceBlocks } from '@/components/rich-lessons/ReferenceBlocks'
import { RichQuiz } from '@/components/rich-lessons/RichQuiz'
import { SectionBody } from '@/components/rich-lessons/SectionBody'
import { SectionNav } from '@/components/rich-lessons/SectionNav'
import { ShareLesson } from '@/components/learn/ShareLesson'
import { Button } from '@/components/ui/button'
import { useRichLessonProgress } from '@/hooks/useRichLessonProgress'
import { getRichLesson, type RichLesson } from '@/lib/rich-lessons'

const backClass = 'inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent underline-offset-4 hover:underline'

function BackLink() {
  const { t } = useTranslation()
  return (
    <Link to="/learn" className={backClass}>
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t('richLesson.back')}
    </Link>
  )
}

function Guide({ lesson }: { lesson: RichLesson }) {
  const { t } = useTranslation()
  const { progress, markSeen, recordScore } = useRichLessonProgress(lesson.slug)
  const [current, setCurrent] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  const last = lesson.sections.length - 1
  const { heading, body, doThis } = lesson.sections[current]

  // A section counts as seen once the reader reaches it.
  useEffect(() => {
    markSeen(current)
    if (moved.current) headingRef.current?.focus({ preventScroll: false })
  }, [current, markSeen])

  const go = (i: number) => {
    moved.current = true
    setCurrent(Math.min(Math.max(i, 0), last))
  }
  const percent = Math.round(((current + 1) / lesson.sections.length) * 100)

  return (
    <div>
      <BackLink />
      <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{lesson.title}</h1>
      <p className="mt-2 max-w-[65ch] text-muted-foreground">{lesson.summary}</p>
      <p className="tabular mt-2 text-sm text-muted-foreground">
        {t('richLesson.readTime', { count: lesson.readMinutes })} · {t('richLesson.englishOnly')}
      </p>

      <div
        role="progressbar"
        aria-label={t('richLesson.sectionOf', { current: current + 1, total: lesson.sections.length })}
        aria-valuemin={1}
        aria-valuemax={lesson.sections.length}
        aria-valuenow={current + 1}
        className="mt-6 lg:hidden"
      >
        <p className="tabular text-sm font-medium">{t('richLesson.sectionOf', { current: current + 1, total: lesson.sections.length })}</p>
        <div className="mt-1 h-2 overflow-hidden rounded-sm bg-muted">
          <div className="h-full bg-success" style={{ inlineSize: `${percent}%` }} />
        </div>
      </div>

      <div className="mt-8 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
        <SectionNav sections={lesson.sections} current={current} seen={progress.sectionsSeen} onSelect={go} />
        <div className="min-w-0">
          {/* Guided lessons are English only. */}
          <ListenButton key={current} text={[heading, body, doThis].join('\n')} lang="en" />
          <SectionBody section={lesson.sections[current]} headingRef={headingRef} />
          <div className="mt-6 flex max-w-[65ch] items-center justify-between gap-3">
            <Button variant="outline" onClick={() => go(current - 1)} disabled={current === 0}>
              <ArrowLeft aria-hidden className="rtl:rotate-180" />
              {t('richLesson.previous')}
            </Button>
            <Button variant="outline" onClick={() => go(current + 1)} disabled={current === last}>
              {t('richLesson.next')}
              <ArrowRight aria-hidden className="rtl:rotate-180" />
            </Button>
          </div>
          <p className="mt-6 max-w-[65ch] text-sm text-muted-foreground">{t('richLesson.finishHint')}</p>
          <ReferenceBlocks lesson={lesson} />
          <RichQuiz lesson={lesson} bestScore={progress.bestScore} onScored={recordScore} />
          <ShareLesson title={lesson.title} summary={lesson.summary} />
        </div>
      </div>
    </div>
  )
}

export function RichLessonPage() {
  const { t } = useTranslation()
  const { slug } = useParams()
  const lesson = getRichLesson(slug)
  if (!lesson) {
    return (
      <div>
        <BackLink />
        <h1 className="mt-2 text-3xl font-semibold">{t('richLesson.notFoundTitle')}</h1>
        <p className="mt-2 text-muted-foreground">{t('richLesson.notFoundBody')}</p>
      </div>
    )
  }
  return <Guide key={lesson.slug} lesson={lesson} />
}
