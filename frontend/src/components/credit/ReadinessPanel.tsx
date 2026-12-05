import { useTranslation } from 'react-i18next'
import type { CreditOverview } from '@/types/models'
import { TIERS } from './constants'
import { formatNumber, formatRange } from './format'

export function ReadinessPanel({ data }: { data: CreditOverview }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const current = TIERS.indexOf(data.readiness_tier)
  const range = formatRange(data.score_range, locale)

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-muted-foreground">{t('creditPage.readiness.current')}</p>
        <p className="font-display text-2xl font-semibold" data-testid="credit-tier">
          {t(`creditPage.readiness.tier.${data.readiness_tier}`)}
        </p>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">
          {t(`creditPage.readiness.hint.${data.readiness_tier}`)}
        </p>
      </div>

      <ol className="grid grid-cols-4 gap-2" aria-label={t('creditPage.readiness.trackLabel')}>
        {TIERS.map((tier, i) => (
          <li key={tier} aria-current={i === current ? 'step' : undefined}>
            <div className={`h-1.5 rounded-sm ${i <= current ? 'bg-secondary' : 'bg-muted'}`} />
            <p className={`mt-2 text-xs ${i === current ? 'font-semibold' : 'text-muted-foreground'}`}>
              {t(`creditPage.readiness.tier.${tier}`)}
            </p>
          </li>
        ))}
      </ol>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-xs text-muted-foreground">{t('creditPage.readiness.range')}</dt>
          <dd className="tabular font-display text-2xl font-semibold" data-testid="credit-range">
            {range ?? <span className="text-base font-medium text-muted-foreground">{t('creditPage.readiness.rangeNone')}</span>}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t('creditPage.readiness.streak')}</dt>
          <dd className="tabular font-display text-2xl font-semibold">{formatNumber(data.on_time_streak_months, locale)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t('creditPage.readiness.months')}</dt>
          <dd className="tabular font-display text-2xl font-semibold">{formatNumber(data.reported_months, locale)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t('creditPage.readiness.rate')}</dt>
          <dd className="tabular font-display text-2xl font-semibold">
            {formatNumber(data.on_time_rate, locale, { style: 'percent', maximumFractionDigits: 0 })}
          </dd>
        </div>
      </dl>
      <p className="max-w-prose text-xs text-muted-foreground">{t('creditPage.readiness.rangeNote')}</p>
    </div>
  )
}
