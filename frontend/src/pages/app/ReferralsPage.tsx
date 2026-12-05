import { useTranslation } from 'react-i18next'

// Placeholder: the owning feature task replaces this file.
export function ReferralsPage() {
  const { t } = useTranslation()
  return <h1 className="text-3xl font-semibold md:text-4xl">{t('shell.nav.referrals')}</h1>
}
