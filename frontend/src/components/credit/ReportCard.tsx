import { Check, Copy, Download, ExternalLink, Link2Off } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@/components/reports/ConfirmDialog'
import { SnapshotSummary } from '@/components/reports/SnapshotSummary'
import { shareUrl } from '@/components/reports/shareUrl'
import { StatusBadge } from '@/components/reports/StatusBadge'
import { useFormat } from '@/components/reports/useFormat'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useDownloadReportPdf, useRevokeReport } from '@/hooks/useReports'
import { ApiError } from '@/lib/api-client'
import type { LandlordReportOut } from '@/types/models'

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fall back to a hidden textarea (older browsers, insecure contexts, denied permission).
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.insetInlineStart = '-9999px'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

interface ReportCardProps {
  report: LandlordReportOut
  /** Free accounts can still see and revoke old links, but PDF download needs Plus. */
  canDownload?: boolean
}

export function ReportCard({ report, canDownload = true }: ReportCardProps) {
  const { t } = useTranslation()
  const f = useFormat()
  const download = useDownloadReportPdf()
  const revoke = useRevokeReport()
  const [confirming, setConfirming] = useState(false)
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const active = report.status === 'ACTIVE'
  const link = shareUrl(report)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function onCopy() {
    const ok = await copyText(link)
    setCopy(ok ? 'copied' : 'failed')
    clearTimeout(timer.current)
    if (ok) timer.current = setTimeout(() => setCopy('idle'), 3000)
  }

  const downloadError = download.error
    ? download.error instanceof ApiError && download.error.code === 'PLUS_REQUIRED'
      ? t('reportsPage.errors.PLUS_REQUIRED')
      : t('reportsPage.card.downloadError')
    : null

  return (
    <Card className="p-5 sm:p-6" data-testid="report-card">
      <article aria-labelledby={`report-${report.id}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id={`report-${report.id}`} className="text-base">
              <span className="text-xs font-normal text-muted-foreground">{t('reportsPage.card.verificationId')}</span>
              <br />
              <span dir="ltr" className="tabular inline-block font-mono text-base font-semibold">
                {report.snapshot.verification_id}
              </span>
            </h3>
          </div>
          <StatusBadge status={report.status} />
        </div>

        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">{t('reportsPage.card.created')}</dt>
            <dd className="tabular">{f.date(report.created_at)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">
              {report.status === 'REVOKED' ? t('reportsPage.card.revokedOn') : report.status === 'EXPIRED' ? t('reportsPage.card.expiredOn') : t('reportsPage.card.expires')}
            </dt>
            <dd className="tabular">{f.date(report.status === 'REVOKED' && report.revoked_at ? report.revoked_at : report.expires_at)}</dd>
          </div>
        </dl>

        <SnapshotSummary snapshot={report.snapshot} className="mt-5 border-t pt-5" />

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-5">
          {canDownload && (
            <Button variant="outline" onClick={() => download.mutate(report)} disabled={download.isPending}>
              <Download aria-hidden className="rtl:-scale-x-100" />
              {download.isPending ? t('reportsPage.card.downloading') : t('reportsPage.card.download')}
            </Button>
          )}
          {active && (
            <>
              <Button variant="outline" onClick={() => void onCopy()}>
                {copy === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copy === 'copied' ? t('reportsPage.card.copied') : t('reportsPage.card.copy')}
              </Button>
              <Button variant="outline" asChild>
                <a href={link} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden className="rtl:-scale-x-100" />
                  {t('reportsPage.card.open')}
                  <span className="sr-only"> {t('reportsPage.card.newTab')}</span>
                </a>
              </Button>
              <Button variant="ghost" className="text-accent" onClick={() => setConfirming(true)}>
                <Link2Off aria-hidden />
                {t('reportsPage.card.revoke')}
              </Button>
            </>
          )}
        </div>

        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-success">
          {copy === 'copied' ? t('reportsPage.card.copiedStatus') : ''}
        </p>
        {copy === 'failed' && (
          <div role="alert" className="mt-1 space-y-2 text-sm">
            <p>{t('reportsPage.card.copyFailed')}</p>
            <input
              readOnly
              dir="ltr"
              value={link}
              aria-label={t('reportsPage.card.linkLabel')}
              onFocus={(e) => e.currentTarget.select()}
              className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
            />
          </div>
        )}
        {downloadError && <p role="alert" className="mt-1 text-sm text-destructive">{downloadError}</p>}

        {confirming && (
          <ConfirmDialog
            title={t('reportsPage.revoke.title')}
            body={t('reportsPage.revoke.body')}
            confirmLabel={revoke.isPending ? t('reportsPage.revoke.working') : t('reportsPage.revoke.confirm')}
            cancelLabel={t('reportsPage.revoke.cancel')}
            busy={revoke.isPending}
            error={revoke.isError ? t('reportsPage.revoke.error') : null}
            onCancel={() => {
              revoke.reset()
              setConfirming(false)
            }}
            onConfirm={() => revoke.mutate(report.id, { onSuccess: () => setConfirming(false) })}
          />
        )}
      </article>
    </Card>
  )
}
