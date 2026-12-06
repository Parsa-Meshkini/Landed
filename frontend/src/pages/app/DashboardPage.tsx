import { useTranslation } from 'react-i18next'
import { CreditBlock } from '@/components/dashboard/CreditBlock'
import { LessonBlock } from '@/components/dashboard/LessonBlock'
import { ProgressBlock } from '@/components/dashboard/ProgressBlock'
import { useAuth } from '@/hooks/useAuth'

export function DashboardPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const firstName = user?.name.trim().split(/\s+/)[0] ?? ''

  return (
    <div>
      <h1 className="text-3xl font-semibold md:text-4xl">{firstName ? t('shell.dashboard.greeting', { name: firstName }) : t('shell.dashboard.greetingNoName')}</h1>
      <p className="mb-8 mt-2 text-muted-foreground">{t('shell.dashboard.subtitle')}</p>
      <ProgressBlock />
      <CreditBlock />
      <LessonBlock />
    </div>
  )
}
