import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import type { SubscriptionTier } from '@/types/models'

const VARIANT = { FREE: 'neutral', PLUS: 'plus', CAMPUS_PASS: 'success' } as const
const LABEL = { FREE: 'free', PLUS: 'plus', CAMPUS_PASS: 'campus' } as const

export function PlanBadge({ tier }: { tier: SubscriptionTier }) {
  const { t } = useTranslation()
  return (
    <Badge variant={VARIANT[tier]} data-testid="plan-badge" aria-label={t('shell.plan.label', { plan: t(`shell.plan.${LABEL[tier]}`) })}>
      {t(`shell.plan.${LABEL[tier]}`)}
    </Badge>
  )
}
