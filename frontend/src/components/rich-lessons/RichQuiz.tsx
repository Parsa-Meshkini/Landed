import { Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { PASS_SCORE, type RichLesson } from '@/lib/rich-lessons'

interface Props {
  lesson: RichLesson
  bestScore: number | null
  onScored: (score: number, passed: boolean) => void
}

/** Browser-graded quiz. Answers ship in the bundle (see rich-lessons.ts), so this is practice, not certification. */
export function RichQuiz({ lesson, bestScore, onScored }: Props) {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState<(number | null)[]>(() => lesson.quiz.map(() => null))
  const [submitted, setSubmitted] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)
  const total = lesson.quiz.length
  const score = lesson.quiz.reduce((n, q, i) => n + (answers[i] === q.correctIndex ? 1 : 0), 0)
  const allAnswered = answers.every((a) => a !== null)

  useEffect(() => {
    if (submitted) summaryRef.current?.focus()
  }, [submitted])

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!allAnswered) return
    setSubmitted(true)
    onScored(score, score >= PASS_SCORE)
  }
  function retry() {
    setAnswers(lesson.quiz.map(() => null))
    setSubmitted(false)
  }

  return (
    <section aria-labelledby="rl-quiz" className="mt-12 max-w-[65ch] border-t pt-8">
      <h2 id="rl-quiz" className="font-display text-xl font-semibold">{t('richLesson.quizTitle')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('richLesson.quizIntro', { pass: PASS_SCORE, total })}</p>
      {bestScore !== null ? (
        <p className="tabular mt-1 text-sm font-medium">{t('richLesson.best', { score: bestScore, total })}</p>
      ) : null}

      {submitted ? (
        <div ref={summaryRef} tabIndex={-1} role="status" className="mt-4 rounded-lg border bg-paper p-4 outline-none">
          <p className="tabular font-display text-lg font-semibold">{t('richLesson.score', { score, total })}</p>
          <p className="mt-1 text-sm">
            {score >= PASS_SCORE ? t('richLesson.passed') : t('richLesson.notPassed', { pass: PASS_SCORE, total })}
          </p>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-4 space-y-6">
        {lesson.quiz.map((q, qi) => {
          const ok = answers[qi] === q.correctIndex
          return (
            <fieldset key={qi} disabled={submitted} className="min-w-0 border-0 p-0">
              <legend className="font-medium">
                <span className="tabular me-2 text-sm text-muted-foreground">{t('richLesson.question', { n: qi + 1 })}</span>
                <span className="block">{q.prompt}</span>
              </legend>
              <div className="mt-2 space-y-1">
                {q.options.map((opt, oi) => (
                  <label
                    key={oi}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 has-[:checked]:border-navy has-[:checked]:bg-muted"
                  >
                    <input
                      type="radio"
                      name={`rq-${qi}`}
                      checked={answers[qi] === oi}
                      onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                      className="size-5 accent-secondary"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
              {submitted ? (
                <div className="mt-2 text-sm">
                  <p className="flex items-center gap-1 font-semibold">
                    {ok ? <Check aria-hidden className="size-4 text-success" /> : <X aria-hidden className="size-4 text-destructive" />}
                    {ok ? t('richLesson.correct') : t('richLesson.incorrect')}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    <span className="font-medium text-foreground">{t('richLesson.explanation')}: </span>
                    {q.explanation}
                  </p>
                </div>
              ) : null}
            </fieldset>
          )
        })}
        {submitted ? (
          <Button type="button" variant="outline" onClick={retry}>{t('richLesson.retry')}</Button>
        ) : (
          <div>
            <Button type="submit" disabled={!allAnswered}>{t('richLesson.submit')}</Button>
            {allAnswered ? null : <p className="mt-2 text-sm text-muted-foreground">{t('richLesson.answerAll')}</p>}
          </div>
        )}
      </form>
    </section>
  )
}
