import { CircleCheck, Clock, Gift } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '@/components/billing/format'
import { Badge } from '@/components/ui/badge'
import type { ReferralEntry, ReferralStatus } from '@/types/models'

const STATUS = {
  PENDING: { Icon: Clock, variant: 'neutral' },
  QUALIFIED: { Icon: CircleCheck, variant: 'outline' },
  REWARDED: { Icon: Gift, variant: 'success' },
} as const

function StatusBadge({ status }: { status: ReferralStatus }) {
  const { t } = useTranslation()
  const { Icon, variant } = STATUS[status]
  return (
    <Badge variant={variant} className="gap-1.5 py-1">
      <Icon aria-hidden className="size-3.5" />
      {t(`referralsPage.list.status.${status}`)}
    </Badge>
  )
}

export function ReferralList({ referrals }: { referrals: ReferralEntry[] }) {
  const { t } = useTranslation()
  const { date } = useFormatters()

  if (referrals.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6" data-testid="referrals-empty">
        <p className="font-display text-lg font-semibold">{t('referralsPage.list.emptyTitle')}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t('referralsPage.list.emptyBody')}</p>
      </div>
    )
  }

  return (
    <ul className="divide-y rounded-lg border bg-card">
      {referrals.map((r) => (
        <li key={r.id} className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{r.referee_display_name}</p>
            <p className="text-sm text-muted-foreground">{t('referralsPage.list.joined', { date: date(r.created_at) })}</p>
          </div>
          <div className="flex items-center gap-3">
            {r.status === 'REWARDED' && (
              <span className="text-sm text-success tabular">{t('referralsPage.list.reward', { months: r.reward_months })}</span>
            )}
            <StatusBadge status={r.status} />
          </div>
        </li>
      ))}
    </ul>
  )
}
