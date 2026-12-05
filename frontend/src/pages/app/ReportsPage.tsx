import { FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ReportCard } from '@/components/credit/ReportCard'
import { FreePreview } from '@/components/reports/FreePreview'
import { GenerateReportForm } from '@/components/reports/GenerateReportForm'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { useReports } from '@/hooks/useReports'

function ListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-4 motion-safe:animate-pulse">
      <span className="sr-only">{label}</span>
      {[0, 1].map((i) => (
        <div key={i} className="h-72 rounded-lg border bg-muted/50" />
      ))}
    </div>
  )
}

export function ReportsPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const isPlus = user?.plan.is_plus ?? false
  const { data, isPending, isError, refetch } = useReports()
  const reports = data?.reports ?? []

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold md:text-4xl">{t('reportsPage.title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('reportsPage.subtitle')}</p>
      </header>

      {isPlus ? <GenerateReportForm /> : <FreePreview />}

      {(isPlus || reports.length > 0 || isPending || isError) && (
        <section aria-labelledby="reports-list">
          <h2 id="reports-list" className="mb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t('reportsPage.list.title')}
          </h2>
          {isPending ? (
            <ListSkeleton label={t('reportsPage.loading')} />
          ) : isError ? (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border bg-card p-5">
              <p className="text-sm">{t('reportsPage.error')}</p>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                {t('reportsPage.retry')}
              </Button>
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6" data-testid="reports-empty">
              <FileText aria-hidden className="mb-3 size-5 text-muted-foreground" />
              <p className="font-display text-lg font-semibold">{t('reportsPage.list.emptyTitle')}</p>
              <p className="mt-1 max-w-prose text-sm text-muted-foreground">{t('reportsPage.list.emptyBody')}</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {reports.map((report) => (
                <li key={report.id}>
                  <ReportCard report={report} canDownload={isPlus} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
