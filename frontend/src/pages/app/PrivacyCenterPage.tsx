import { useTranslation } from 'react-i18next'
import { ConsentSection } from '@/components/privacy/ConsentSection'
import { DeleteAccountSection } from '@/components/privacy/DeleteAccountSection'
import { ExportSection } from '@/components/privacy/ExportSection'
import { TransparencySection } from '@/components/privacy/TransparencySection'

export function PrivacyCenterPage() {
  const { t } = useTranslation()
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-semibold md:text-4xl">{t('privacyPage.title')}</h1>
      <p className="mb-8 mt-2 text-muted-foreground">{t('privacyPage.subtitle')}</p>
      <ConsentSection />
      <ExportSection />
      <TransparencySection />
      <DeleteAccountSection />
    </div>
  )
}
