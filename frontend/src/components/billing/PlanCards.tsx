import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PLAN_PRICE_CENTS } from '@/lib/prices'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { SubscriptionTier } from '@/types/models'
import { cn } from '@/lib/utils'
import { useFormatters } from './format'

interface PlanCardsProps {
  current: SubscriptionTier
  canUpgrade: boolean
  upgrading: boolean
  onUpgrade: () => void
  onRedeem: () => void
}

const PLANS = [
  { id: 'free', tier: 'FREE', cents: PLAN_PRICE_CENTS.free, features: ['f1', 'f2', 'f3'] },
  { id: 'plus', tier: 'PLUS', cents: PLAN_PRICE_CENTS.plus, features: ['f1', 'f2', 'f3'] },
  { id: 'campus', tier: 'CAMPUS_PASS', cents: PLAN_PRICE_CENTS.campus, features: ['f1', 'f2', 'f3'] },
] as const

export function PlanCards({ current, canUpgrade, upgrading, onUpgrade, onRedeem }: PlanCardsProps) {
  const { t } = useTranslation()
  const { cad } = useFormatters()

  return (
    <ul aria-label={t('settingsPage.plan.cardsLabel')} className="grid gap-4 sm:grid-cols-2">
      {PLANS.map((plan) => {
        const isCurrent = plan.tier === current
        const base = `settingsPage.plan.cards.${plan.id}`
        return (
          <li
            key={plan.id}
            className={cn(
              'flex flex-col rounded-lg border bg-card p-5',
              plan.id === 'campus' && 'sm:col-span-2',
              isCurrent && 'border-2 border-foreground',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold">{t(`${base}.name`)}</h3>
              {isCurrent && <Badge variant="plus">{t('settingsPage.plan.currentBadge')}</Badge>}
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular">
              <bdi>{cad(plan.cents)}</bdi>
            </p>
            <p className="text-sm text-muted-foreground">{t(`${base}.period`)}</p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  <span>{t(`${base}.${f}`)}</span>
                </li>
              ))}
            </ul>
            {plan.id === 'plus' && canUpgrade && (
              <Button className="mt-5" onClick={onUpgrade} disabled={upgrading}>
                {upgrading ? t('settingsPage.plan.upgrading') : t('settingsPage.plan.upgrade')}
              </Button>
            )}
            {plan.id === 'campus' && current !== 'CAMPUS_PASS' && current !== 'PLUS' && (
              <Button className="mt-5" variant="outline" onClick={onRedeem}>
                {t('settingsPage.plan.redeem')}
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
