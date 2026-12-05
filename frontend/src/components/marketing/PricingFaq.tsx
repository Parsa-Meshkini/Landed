import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const items = ['1', '2', '3', '4'] as const

export function PricingFaq() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="faq-title" className="mt-16 max-w-3xl">
      <h2 id="faq-title" className="text-2xl font-bold sm:text-3xl">
        {t('marketing.pricing.faq.title')}
      </h2>
      <div className="mt-6 divide-y border-y">
        {items.map((n) => (
          <details key={n} className="group py-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 font-medium [&::-webkit-details-marker]:hidden">
              {t(`marketing.pricing.faq.q${n}`)}
              <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="pb-3 text-muted-foreground">{t(`marketing.pricing.faq.a${n}`)}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
