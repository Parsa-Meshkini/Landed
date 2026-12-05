import { Download } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useExportData } from '@/hooks/usePrivacy'

export function ExportSection() {
  const { t } = useTranslation()
  const exportData = useExportData()
  return (
    <section aria-labelledby="privacy-export" className="border-t py-7">
      <h2 id="privacy-export" className="text-xl font-semibold">
        {t('privacyPage.export.title')}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('privacyPage.export.body')}</p>
      <p className="mb-4 mt-2 text-sm text-muted-foreground">{t('privacyPage.export.contains')}</p>
      <Button variant="outline" disabled={exportData.isPending} onClick={() => exportData.mutate()}>
        <Download aria-hidden />
        {exportData.isPending ? t('privacyPage.export.exporting') : t('privacyPage.export.button')}
      </Button>
      <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm">
        {exportData.isSuccess ? (
          <span className="text-success">{t('privacyPage.export.done', { filename: exportData.data })}</span>
        ) : null}
        {exportData.isError ? <span className="text-destructive">{t('privacyPage.export.error')}</span> : null}
      </p>
    </section>
  )
}
