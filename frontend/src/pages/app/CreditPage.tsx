import { useTranslation } from 'react-i18next'
import { AccountsPanel } from '@/components/credit/AccountsPanel'
import { CheckIn, PaymentHistory } from '@/components/credit/CheckIn'
import { CreditSkeleton } from '@/components/credit/CreditSkeleton'
import { FactorsList } from '@/components/credit/FactorsList'
import { LockedTools, PreviewBanner } from '@/components/credit/PreviewBanner'
import { ReadinessPanel } from '@/components/credit/ReadinessPanel'
import { Section } from '@/components/credit/Section'
import { TrajectoryChart } from '@/components/credit/TrajectoryChart'
import { Button } from '@/components/ui/button'
import { useCreditOverview } from '@/hooks/useCreditOverview'

export function CreditPage() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useCreditOverview()
  const preview = Boolean(data?.preview) || data?.is_plus === false

  return (
    <div className="max-w-4xl">
      <h1 className="text-3xl font-semibold md:text-4xl">{t('creditPage.title')}</h1>
      <p className="mb-6 mt-2 text-muted-foreground">{t('creditPage.subtitle')}</p>

      {isPending ? (
        <CreditSkeleton />
      ) : isError ? (
        <div role="alert" className="flex min-h-40 flex-col items-start justify-center gap-3 border-t py-7">
          <p className="text-sm">{t('creditPage.error')}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            {t('creditPage.retry')}
          </Button>
        </div>
      ) : (
        <>
          <p
            className="mb-6 rounded-lg border bg-card px-4 py-3 text-sm font-medium"
            data-testid="credit-bureau-badge"
          >
            <span className="block text-xs font-normal text-muted-foreground">{t('creditPage.bureau.label')}</span>
            {t('creditPage.bureau.note')}
          </p>

          {preview ? <PreviewBanner /> : null}

          <Section id="credit-readiness" title={t('creditPage.readiness.title')} sample={preview}>
            <ReadinessPanel data={data} />
          </Section>

          <Section id="credit-trajectory" title={t('creditPage.trajectory.title')} sample={preview}>
            <TrajectoryChart points={data.trajectory} />
          </Section>

          <Section id="credit-factors" title={t('creditPage.factors.title')} sample={preview}>
            <FactorsList factors={data.factors} />
          </Section>

          {preview ? (
            <Section id="credit-tools" title={t('creditPage.preview.lockedTitle')}>
              <LockedTools />
            </Section>
          ) : (
            <>
              <Section id="credit-checkin" title={t('creditPage.checkin.title')}>
                <CheckIn accounts={data.accounts} payments={data.recent_payments} />
              </Section>
              <Section id="credit-accounts" title={t('creditPage.accounts.title')}>
                <AccountsPanel accounts={data.accounts} />
              </Section>
              <Section id="credit-history" title={t('creditPage.history.title')}>
                <PaymentHistory accounts={data.accounts} payments={data.recent_payments} />
              </Section>
            </>
          )}
        </>
      )}
    </div>
  )
}
