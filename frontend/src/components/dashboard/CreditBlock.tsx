import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useCreditOverview } from '@/hooks/useCreditOverview'
import type { ReadinessTier } from '@/types/models'
import { Block, BlockError, BlockSkeleton } from './BlockParts'

const TIERS: ReadinessTier[] = ['NO_FILE', 'THIN_FILE', 'BUILDING', 'CREDIT_READY']

function Track({ current, muted }: { current: ReadinessTier; muted?: boolean }) {
  const { t } = useTranslation()
  const index = TIERS.indexOf(current)
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label={t('shell.dashboard.credit.trackLabel')}>
      {TIERS.map((tier, i) => (
        <li key={tier} aria-current={!muted && i === index ? 'step' : undefined}>
          <div className={`h-1.5 rounded-sm ${!muted && i <= index ? 'bg-secondary' : 'bg-muted'}`} />
          <p className={`mt-2 text-xs ${!muted && i === index ? 'font-semibold' : 'text-muted-foreground'}`}>
            {t(`shell.dashboard.credit.tier.${tier}`)}
          </p>
        </li>
      ))}
    </ol>
  )
}

export function CreditBlock() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useCreditOverview()

  return (
    <Block id="dash-credit" title={t('shell.dashboard.credit.title')}>
      {isPending ? (
        <BlockSkeleton label={t('shell.dashboard.loading')} />
      ) : isError ? (
        <BlockError onRetry={() => void refetch()} />
      ) : data.preview ? (
        <div className="space-y-5" data-testid="credit-preview">
          <div aria-hidden className="select-none opacity-60">
            <Track current="BUILDING" muted />
          </div>
          <div>
            <p className="font-display text-lg font-semibold">{t('shell.dashboard.credit.previewTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('shell.dashboard.credit.previewBody')}</p>
          </div>
          <Button asChild>
            <Link to="/settings#plan">{t('shell.dashboard.credit.cta')}</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-5" data-testid="credit-live">
          <div>
            <p className="font-display text-lg font-semibold">
              {t(`shell.dashboard.credit.tier.${data.readiness_tier}`)}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('shell.dashboard.credit.streak', { count: data.on_time_streak_months })}
            </p>
          </div>
          <Track current={data.readiness_tier} />
          <Link
            to="/credit"
            className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            {t('shell.dashboard.credit.open')}
          </Link>
        </div>
      )}
    </Block>
  )
}
