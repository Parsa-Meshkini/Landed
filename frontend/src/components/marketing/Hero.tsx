import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

const rows = ['r1', 'r2', 'r3'] as const

export function Hero() {
  const { t } = useTranslation()
  return (
    <section className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-7">
        <p className="text-sm font-medium text-accent">{t('marketing.hero.eyebrow')}</p>
        <h1 className="mt-4 text-5xl font-bold sm:text-6xl lg:text-7xl">{t('app.tagline')}</h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">{t('marketing.hero.subtitle')}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button asChild size="lg">
            <Link to="/signup">
              {t('marketing.hero.cta')}
              <ArrowRight aria-hidden className="rtl:rotate-180" />
            </Link>
          </Button>
          <Link
            to="/pricing"
            className="inline-flex h-12 items-center text-sm font-medium text-accent underline underline-offset-4"
          >
            {t('marketing.hero.secondary')}
          </Link>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">{t('marketing.hero.note')}</p>
      </div>

      <figure className="self-end lg:col-span-5">
        <div className="rounded-md border bg-card p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('marketing.hero.sample.label')}
          </p>
          <p className="mt-2 font-display text-xl font-semibold">{t('marketing.hero.sample.title')}</p>
          <dl className="mt-5 divide-y border-y">
            {rows.map((row) => (
              <div key={row} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-muted-foreground">{t(`marketing.hero.sample.${row}.label`)}</dt>
                <dd className="font-display text-base font-semibold">
                  {t(`marketing.hero.sample.${row}.value`)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <figcaption className="mt-2 text-xs text-muted-foreground">{t('marketing.hero.sample.note')}</figcaption>
      </figure>
    </section>
  )
}
