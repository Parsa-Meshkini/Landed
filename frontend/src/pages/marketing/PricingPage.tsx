import { useTranslation } from 'react-i18next'
import { MarketingLayout } from '@/components/marketing/MarketingLayout'
import { PricingCards } from '@/components/marketing/PricingCards'
import { PricingFaq } from '@/components/marketing/PricingFaq'

export function PricingPage() {
  const { t } = useTranslation()
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <h1 className="max-w-3xl text-4xl font-bold sm:text-5xl">{t('marketing.pricing.title')}</h1>
        <p className="mt-4 mb-12 max-w-xl text-lg text-muted-foreground">{t('marketing.pricing.subtitle')}</p>
        <PricingCards />
        <PricingFaq />
      </div>
    </MarketingLayout>
  )
}
