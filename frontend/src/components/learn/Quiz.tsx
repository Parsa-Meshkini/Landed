import { ArrowRight, Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useSubmitQuiz } from '@/hooks/useLessons'
import { useOffline } from '@/lib/offline'
import { cn } from '@/lib/utils'
import type { LessonDetail, LessonSummary, QuizResult } from '@/types/models'

interface QuizProps {
  lesson: LessonDetail
  next: LessonSummary | null
}

export function Quiz({ lesson, next }: QuizProps) {
  const { t } = useTranslation()
  const submit = useSubmitQuiz(lesson.slug)
  const offline = useOffline()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<QuizResult | null>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const questions = lesson.quiz
  const total = questions.length
  const needed = Math.ceil((total * 2) / 3)
  const allAnswered = total > 0 && questions.every((q) => answers[q.id])

  useEffect(() => {
    if (result) summaryRef.current?.focus()
  }, [result])

  if (total === 0) return null

  const labelFor = (questionId: string, optionId: string | null) => {
    if (!optionId) return t('learnPage.quiz.unansweredResult')
    const option = questions.find((q) => q.id === questionId)?.options.find((o) => o.id === optionId)
    return option ? t(option.label_key) : optionId
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!allAnswered || submit.isPending) return
    submit.mutate(answers, { onSuccess: (data) => setResult(data) })
  }

  function retry() {
    setAnswers({})
    setResult(null)
    submit.reset()
    headingRef.current?.scrollIntoView?.({ block: 'start' })
    headingRef.current?.focus()
  }

  return (
    <section aria-labelledby="learn-quiz-title" className="mt-12 border-t pt-8">
      <h2 id="learn-quiz-title" ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none md:text-2xl">
        {t('learnPage.quiz.title')}
      </h2>

      {result ? (
        <div className="mt-4 space-y-6">
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="status"
            className={cn(
              'rounded-lg border p-4 outline-none',
              result.passed ? 'border-success bg-success-soft' : 'bg-card',
            )}
          >
            <p className="flex items-center gap-2 font-display text-lg font-semibold">
              {result.passed && <Check aria-hidden className="size-5 text-success" />}
              {result.passed ? t('learnPage.quiz.result.passedTitle') : t('learnPage.quiz.result.failedTitle')}
            </p>
            <p className="tabular mt-1 text-sm">
              {t('learnPage.quiz.result.score', { score: result.score, total: result.total })}{' '}
              {t('learnPage.quiz.result.best', { score: result.best_score, total: result.total })}
              {result.completed && ` ${t('learnPage.quiz.result.completed')}`}
            </p>
          </div>

          <ol className="space-y-5">
            {result.results.map((r, i) => {
              const question = questions.find((q) => q.id === r.question_id)
              return (
                <li key={r.question_id} className="rounded-lg border bg-card p-4 sm:p-5">
                  <p className="text-xs text-muted-foreground">
                    {t('learnPage.quiz.questionOf', { current: i + 1, total: result.total })}
                  </p>
                  <h3 className="mt-1 font-display text-base font-semibold">{question ? t(question.prompt_key) : ''}</h3>
                  <p
                    className={cn(
                      'mt-3 flex items-center gap-2 text-sm font-medium',
                      r.correct ? 'text-success' : 'text-destructive',
                    )}
                  >
                    {r.correct ? <Check aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}
                    {r.correct ? t('learnPage.quiz.correct') : t('learnPage.quiz.incorrect')}
                  </p>
                  {!r.correct && (
                    <p className="mt-1 text-sm">
                      {t('learnPage.quiz.yourAnswer', { answer: labelFor(r.question_id, r.selected) })}
                    </p>
                  )}
                  <p className="mt-1 text-sm">
                    {t('learnPage.quiz.correctAnswer', { answer: labelFor(r.question_id, r.correct_option) })}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{t(r.explanation_key)}</p>
                </li>
              )
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-3">
            {result.passed ? (
              next ? (
                <Button asChild>
                  <Link to={`/learn/${next.slug}`}>
                    {t('learnPage.quiz.next', { title: t(next.title_key) })}
                    <ArrowRight aria-hidden className="rtl:rotate-180" />
                  </Link>
                </Button>
              ) : (
                <Button asChild>
                  <Link to="/learn">{t('learnPage.quiz.finished')}</Link>
                </Button>
              )
            ) : (
              <Button onClick={retry}>{t('learnPage.quiz.retry')}</Button>
            )}
            {result.passed ? (
              <Button variant="outline" onClick={retry}>
                {t('learnPage.quiz.retry')}
              </Button>
            ) : (
              <Button variant="outline" asChild>
                <Link to="/learn">{t('learnPage.quiz.finished')}</Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 space-y-5">
          <p className="text-sm text-muted-foreground">{t('learnPage.quiz.intro', { count: total, needed })}</p>
          {questions.map((q, i) => (
            <fieldset key={q.id} className="rounded-lg border bg-card p-4 sm:p-5">
              <legend className="px-1 font-display text-base font-semibold">
                <span className="tabular block text-xs font-normal text-muted-foreground">
                  {t('learnPage.quiz.questionOf', { current: i + 1, total })}
                </span>
                {t(q.prompt_key)}
              </legend>
              <div className="mt-3 space-y-2">
                {q.options.map((o) => (
                  <label
                    key={o.id}
                    className={cn(
                      'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted',
                      'has-[:checked]:border-foreground has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                    )}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={o.id}
                      checked={answers[q.id] === o.id}
                      onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: o.id }))}
                      className="size-5 shrink-0 accent-navy"
                    />
                    <span>{t(o.label_key)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          {submit.isError && (
            <p role="alert" className="text-sm text-destructive">
              {t('learnPage.quiz.submitError')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!allAnswered || submit.isPending || offline}>
              {submit.isPending ? t('learnPage.quiz.submitting') : t('learnPage.quiz.submit')}
            </Button>
            {offline ? (
              <p className="text-sm text-muted-foreground">{t('shell.offline.quiz')}</p>
            ) : (
              !allAnswered && <p className="text-sm text-muted-foreground">{t('learnPage.quiz.unanswered')}</p>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
