import { Printer, ShieldAlert } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { SnapshotSummary } from '@/components/reports/SnapshotSummary'
import { StatusBadge } from '@/components/reports/StatusBadge'
import { useFormat } from '@/components/reports/useFormat'
import { Button } from '@/components/ui/button'
import { useVerifyReport } from '@/hooks/useReports'
import { ApiError } from '@/lib/api-client'

const BUREAU_NOTE_KEY = 'reportsPage.verify.bureauNote'

function Message({ title, body, role }: { title: string; body: string; role?: 'alert' | 'status' }) {
  return (
    <div role={role} className="rounded-lg border bg-card p-6" data-testid="verify-message">
      <ShieldAlert aria-hidden className="mb-3 size-6 text-muted-foreground" />
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 max-w-prose text-sm text-muted-foreground">{body}</p>
    </div>
  )
}

/** Public landlord view of a report. Shows only what the API returns in `snapshot`. */
export function PublicVerifyPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const { token = '' } = useParams()
  const { data, isPending, isError, error, refetch } = useVerifyReport(token)

  // A report link is private: keep it out of search engines.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b print:border-0">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-2">
          <Wordmark to="/" />
          <LanguageSwitcher className="print:hidden" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-8 print:py-0">
        {isPending ? (
          <div role="status" aria-busy="true" className="space-y-4 motion-safe:animate-pulse">
            <span className="sr-only">{t('reportsPage.loading')}</span>
            <div className="h-8 w-2/3 rounded-sm bg-muted" />
            <div className="h-64 rounded-lg border bg-muted/50" />
          </div>
        ) : isError ? (
          error instanceof ApiError && error.status === 404 ? (
            <Message role="alert" title={t('reportsPage.verify.notFoundTitle')} body={t('reportsPage.verify.notFoundBody')} />
          ) : (
            <div className="space-y-4">
              <Message role="alert" title={t('reportsPage.verify.errorTitle')} body={t('reportsPage.verify.errorBody')} />
              <Button variant="outline" onClick={() => void refetch()}>{t('reportsPage.retry')}</Button>
            </div>
          )
        ) : data.status === 'VALID' && data.snapshot ? (
          <article aria-labelledby="verify-title" className="space-y-6" data-testid="verify-valid">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t('reportsPage.verify.kicker')}
                </p>
                <h1 id="verify-title" className="text-3xl font-semibold">{data.snapshot.full_name}</h1>
              </div>
              <StatusBadge status="VALID" />
            </div>

            <div className="rounded-lg border bg-card p-5 sm:p-6 print:border-0 print:p-0">
              <SnapshotSummary snapshot={data.snapshot} variant="full" />
            </div>

            <dl className="grid grid-cols-1 gap-4 rounded-lg border bg-card p-5 text-sm sm:grid-cols-3 sm:p-6 print:border-0 print:p-0">
              <div>
                <dt className="text-xs text-muted-foreground">{t('reportsPage.verify.generated')}</dt>
                <dd className="tabular">{f.date(data.snapshot.generated_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t('reportsPage.verify.expires')}</dt>
                <dd className="tabular">{f.date(data.expires_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t('reportsPage.card.verificationId')}</dt>
                <dd dir="ltr" className="tabular text-start font-mono font-semibold">{data.verification_id}</dd>
              </div>
            </dl>

            <p className="text-xs text-muted-foreground" data-testid="verify-note">
              {t(BUREAU_NOTE_KEY)}
            </p>

            <Button variant="outline" className="print:hidden" onClick={() => window.print()}>
              <Printer aria-hidden />
              {t('reportsPage.verify.print')}
            </Button>
          </article>
        ) : (
          <div className="space-y-4" data-testid="verify-inactive">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {t('reportsPage.card.verificationId')}{' '}
                <span dir="ltr" className="tabular font-mono font-semibold text-foreground">{data.verification_id}</span>
              </p>
              <StatusBadge status={data.status === 'EXPIRED' ? 'EXPIRED' : 'REVOKED'} />
            </div>
            <Message
              role="status"
              title={t(`reportsPage.verify.${data.status}Title`)}
              body={t(`reportsPage.verify.${data.status}Body`, { date: f.date(data.expires_at) })}
            />
          </div>
        )}
      </main>
    </div>
  )
}
