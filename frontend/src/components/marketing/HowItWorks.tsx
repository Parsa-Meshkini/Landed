import { useTranslation } from 'react-i18next'

const steps = ['s1', 's2', 's3', 's4'] as const

export function HowItWorks() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="how-title" className="border-t bg-muted">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <h2 id="how-title" className="text-3xl font-bold sm:text-4xl">
          {t('marketing.how.title')}
        </h2>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step} className="border-t-2 border-foreground pt-4">
              <p className="font-display text-sm font-semibold text-accent">{index + 1}</p>
              <h3 className="mt-2 text-lg font-semibold">{t(`marketing.how.${step}.title`)}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t(`marketing.how.${step}.body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
