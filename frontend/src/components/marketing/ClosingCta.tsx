import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function ClosingCta() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="cta-title" className="border-t">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <h2 id="cta-title" className="max-w-2xl text-3xl font-bold sm:text-5xl">
          {t('marketing.cta.title')}
        </h2>
        <p className="mt-4 max-w-xl text-muted-foreground">{t('marketing.cta.body')}</p>
        <Button asChild size="lg" className="mt-8">
          <Link to="/signup">
            {t('marketing.cta.button')}
            <ArrowRight aria-hidden className="rtl:rotate-180" />
          </Link>
        </Button>
      </div>
    </section>
  )
}
