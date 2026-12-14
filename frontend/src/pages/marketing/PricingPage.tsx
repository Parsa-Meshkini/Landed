import { useTranslation } from 'react-i18next'
import { usePageMeta } from '@/hooks/usePageMeta'
import { MarketingLayout } from '@/components/marketing/MarketingLayout'
import { PricingCards } from '@/components/marketing/PricingCards'
import { PricingFaq } from '@/components/marketing/PricingFaq'

export function PricingPage() {
  const { t } = useTranslation()
  usePageMeta({
    title: 'Pricing | Landed',
    description: 'Landed is free to start. Plus is CA$5.99 a month for credit building, and Campus Pass covers a whole school or settlement organization.',
    path: '/pricing',
  })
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
