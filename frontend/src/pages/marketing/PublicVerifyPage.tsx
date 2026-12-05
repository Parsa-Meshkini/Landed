import { useTranslation } from 'react-i18next'
import { MarketingLayout } from '@/components/marketing/MarketingLayout'

// Placeholder: P-3.2 replaces this file (public landlord report verification, no auth).
export function PublicVerifyPage() {
  const { t } = useTranslation()
  return (
    <MarketingLayout>
      <div className="mx-auto w-full max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-semibold md:text-4xl">{t('app.name')}</h1>
      </div>
    </MarketingLayout>
  )
}
