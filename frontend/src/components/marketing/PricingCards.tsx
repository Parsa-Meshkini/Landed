import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { PLAN_PRICE_CENTS } from '@/lib/prices'
import { cn } from '@/lib/utils'

const plans = [
  { id: 'free', to: '/signup', variant: 'outline' },
  { id: 'plus', to: '/signup', variant: 'primary', featured: true },
  { id: 'campus', to: '/signup', variant: 'outline' },
] as const

export function PricingCards() {
  const { t } = useTranslation()
  return (
    <ul aria-label={t('marketing.pricing.planList')} className="grid gap-6 lg:grid-cols-3">
      {plans.map((plan) => {
        const features = t(`marketing.pricing.${plan.id}.features`, { returnObjects: true }) as string[]
        const featured = 'featured' in plan
        return (
          <li
            key={plan.id}
            className={cn(
              'flex flex-col rounded-md bg-card p-6 sm:p-8',
              featured ? 'border-2 border-foreground' : 'border',
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">{t(`marketing.pricing.${plan.id}.name`)}</h2>
              {featured && (
                <span className="rounded-sm bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground">
                  {t('marketing.pricing.popular')}
                </span>
              )}
            </div>
            <p className="mt-6 font-display text-5xl font-bold">
              <span dir="ltr">{t(`marketing.pricing.${plan.id}.price`, { price: PLAN_PRICE_CENTS[plan.id] })}</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{t(`marketing.pricing.${plan.id}.period`)}</p>
            <p className="mt-4">{t(`marketing.pricing.${plan.id}.blurb`)}</p>
            <ul className="mt-6 flex-1 space-y-3 border-t pt-6 text-sm">
              {features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant={plan.variant} size="lg" className="mt-8 whitespace-normal text-center">
              <Link to={plan.to}>{t(`marketing.pricing.${plan.id}.cta`)}</Link>
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
