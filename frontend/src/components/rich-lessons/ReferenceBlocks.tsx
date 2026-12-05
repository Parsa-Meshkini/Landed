import { ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isSourcesVerified, type RichLesson } from '@/lib/rich-lessons'

const h2 = 'font-display text-xl font-semibold'

/** Key terms, common mistakes, worked example, sources and the closing disclaimer. */
export function ReferenceBlocks({ lesson }: { lesson: RichLesson }) {
  const { t } = useTranslation()
  return (
    <div className="mt-12 max-w-[65ch] space-y-10 border-t pt-8">
      {lesson.keyTerms.length > 0 ? (
        <section aria-labelledby="rl-terms">
          <h2 id="rl-terms" className={h2}>{t('richLesson.keyTerms')}</h2>
          <dl className="mt-3 divide-y border-y">
            {lesson.keyTerms.map((k) => (
              <div key={k.term} className="py-3">
                <dt className="font-semibold">
                  {k.term}
                  {k.keepEnglish ? (
                    <span className="ms-2 rounded-sm bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {t('richLesson.keepEnglish')}
                    </span>
                  ) : null}
                </dt>
                <dd className="mt-1 text-sm text-muted-foreground">{k.definition}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <section aria-labelledby="rl-mistakes" className="rounded-lg border bg-paper p-5">
        <h2 id="rl-mistakes" className={h2}>{t('richLesson.mistakes')}</h2>
        <ul className="mt-3 list-disc space-y-2 ps-5">
          {lesson.mistakes.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rl-example">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{lesson.example.label}</p>
        <h2 id="rl-example" className={h2}>{lesson.example.title}</h2>
        <div className="mt-3 space-y-3 border-s-2 ps-4">
          {lesson.example.content.split(/\n\s*\n/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
      </section>

      <section aria-labelledby="rl-sources">
        <h2 id="rl-sources" className={h2}>{t('richLesson.sources')}</h2>
        {isSourcesVerified(lesson.slug) ? null : (
          <p role="note" className="mt-3 border-s-4 border-accent bg-muted px-4 py-2 text-sm font-medium">
            {t('richLesson.sourcesNotice')}
          </p>
        )}
        <ul className="mt-3 space-y-3">
          {lesson.sources.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1 text-accent underline underline-offset-4"
              >
                {s.title}
                <ExternalLink aria-hidden className="size-4" />
                <span className="sr-only">({t('richLesson.openSource')})</span>
              </a>
              <p className="text-sm text-muted-foreground">{t('richLesson.lastChecked', { date: s.lastVerified })}</p>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-muted-foreground">{lesson.footer}</p>
    </div>
  )
}
