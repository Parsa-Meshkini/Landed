import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CampusPassTable, PartnerClicks, ReferralFunnel, Section } from '@/components/admin/AdminSections'
import { KpiGauge } from '@/components/admin/KpiGauge'
import { Button } from '@/components/ui/button'
import { useAdminKpis } from '@/hooks/useAdminKpis'
import { ApiError } from '@/lib/api-client'

export function AdminKpisPage() {
  const { t, i18n } = useTranslation()
  const { data, isPending, isError, error, refetch, isFetching } = useAdminKpis()
  const denied = error instanceof ApiError && error.status === 403

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold md:text-4xl">{t('adminPage.title')}</h1>
          <p className="mt-2 text-muted-foreground">{t('adminPage.subtitle')}</p>
        </div>
        {data ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="tabular text-sm text-muted-foreground">
              {t('adminPage.generatedAt', {
                time: new Date(data.generated_at).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }),
              })}
            </p>
            <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
              <RefreshCw aria-hidden className={isFetching ? 'motion-safe:animate-spin' : undefined} />
              {isFetching ? t('adminPage.refreshing') : t('adminPage.refresh')}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mt-8">
        {isPending ? (
          <div role="status" aria-busy="true" className="grid gap-4 motion-safe:animate-pulse sm:grid-cols-2 xl:grid-cols-4">
            <span className="sr-only">{t('adminPage.loading')}</span>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-36 rounded-lg bg-muted" />
            ))}
          </div>
        ) : denied ? (
          <div role="alert" className="space-y-3 border-t pt-6">
            <h2 className="text-xl font-semibold">{t('adminPage.denied.title')}</h2>
            <p className="text-muted-foreground">{t('adminPage.denied.body')}</p>
            <Link to="/dashboard" className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline-offset-4 hover:underline">
              {t('adminPage.denied.back')}
            </Link>
          </div>
        ) : isError ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-sm">{t('adminPage.error')}</p>
            <Button variant="outline" onClick={() => void refetch()}>
              {t('adminPage.retry')}
            </Button>
          </div>
        ) : (
          <>
            <section aria-labelledby="admin-kpis">
              <h2 id="admin-kpis" className="mb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {t('adminPage.kpis.title')}
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {data.kpis.map((metric) => (
                  <KpiGauge key={metric.key} metric={metric} />
                ))}
              </ul>
            </section>
            <div className="mt-8">
              <Section id="admin-campus" title={t('adminPage.campus.title')}>
                <CampusPassTable rows={data.campus_pass} />
              </Section>
              <Section id="admin-referrals" title={t('adminPage.referrals.title')}>
                <ReferralFunnel referrals={data.referrals} />
              </Section>
              <Section id="admin-clicks" title={t('adminPage.clicks.title')}>
                <PartnerClicks rows={data.partner_clicks} />
              </Section>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
