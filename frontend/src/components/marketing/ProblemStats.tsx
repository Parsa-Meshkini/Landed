import { useTranslation } from 'react-i18next'

const stats = ['s1', 's2', 's3'] as const

export function ProblemStats() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="stats-title" className="border-t bg-secondary text-secondary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <h2 id="stats-title" className="text-3xl font-bold sm:text-4xl">
          {t('marketing.stats.title')}
        </h2>
        <dl className="mt-10 grid gap-10 md:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat} className="border-t border-mist/40 pt-4">
              <dt className="font-display text-5xl font-bold">{t(`marketing.stats.${stat}.figure`)}</dt>
              <dd className="mt-3 text-mist">{t(`marketing.stats.${stat}.text`)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-sm text-mist">{t('marketing.stats.source')}</p>
      </div>
    </section>
  )
}
