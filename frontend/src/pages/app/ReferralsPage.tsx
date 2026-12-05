import { useTranslation } from 'react-i18next'
import { ReferralList } from '@/components/referrals/ReferralList'
import { ShareCard } from '@/components/referrals/ShareCard'
import { Button } from '@/components/ui/button'
import { useReferrals } from '@/hooks/useReferrals'

function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-4 motion-safe:animate-pulse">
      <span className="sr-only">{label}</span>
      <div className="h-40 rounded-lg bg-muted" />
      <div className="h-16 rounded-lg bg-muted" />
      <div className="h-32 rounded-lg bg-muted" />
    </div>
  )
}

export function ReferralsPage() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useReferrals()

  return (
    <div>
      <h1 className="text-3xl font-semibold md:text-4xl">{t('referralsPage.title')}</h1>
      <p className="mb-6 mt-2 text-muted-foreground">{t('referralsPage.subtitle')}</p>

      <section aria-labelledby="ref-how" className="mb-8">
        <h2 id="ref-how" className="font-display text-xl font-semibold">
          {t('referralsPage.how.title')}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t('referralsPage.how.body')}</p>
      </section>

      {isPending ? (
        <Skeleton label={t('referralsPage.loading')} />
      ) : isError ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-sm">{t('referralsPage.error')}</p>
          <Button variant="outline" onClick={() => void refetch()}>
            {t('referralsPage.retry')}
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          <ShareCard summary={data} />
          <dl className="grid grid-cols-3 gap-3" aria-label={t('referralsPage.stats.label')}>
            {(
              [
                ['referred', data.total_referred],
                ['qualified', data.qualified],
                ['months', data.rewarded_months],
              ] as const
            ).map(([key, value]) => (
              <div key={key} className="rounded-lg border bg-card p-4">
                <dd className="font-display text-3xl font-bold tabular">{value}</dd>
                <dt className="mt-1 text-sm text-muted-foreground">{t(`referralsPage.stats.${key}`)}</dt>
              </div>
            ))}
          </dl>
          <section aria-labelledby="ref-list">
            <h2 id="ref-list" className="mb-3 font-display text-xl font-semibold">
              {t('referralsPage.list.title')}
            </h2>
            <ReferralList referrals={data.referrals} />
          </section>
        </div>
      )}
    </div>
  )
}
