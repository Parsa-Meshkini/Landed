import { useTranslation } from 'react-i18next'
import { WhatsAppShare } from '@/components/referrals/WhatsAppShare'
import { useAuth } from '@/hooks/useAuth'

/** Shares the lesson's summary with the sender's sign-up link: lessons themselves need an account. */
export function ShareLesson({ title, summary }: { title: string; summary: string }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  if (!user) return null
  const link = `${window.location.origin}/signup?ref=${user.referral_code}`
  return (
    <div className="mt-8">
      <WhatsAppShare text={`${title}\n${summary}\n\n${t('referralsPage.share.message')} ${link}`} />
    </div>
  )
}
