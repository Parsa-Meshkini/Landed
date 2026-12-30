import { useTranslation } from 'react-i18next'
import type { ReferralSummary } from '@/types/models'
import { CopyRow } from './CopyRow'
import { WhatsAppShare } from './WhatsAppShare'

export function ShareCard({ summary }: { summary: ReferralSummary }) {
  const { t } = useTranslation()

  return (
    <div className="space-y-5 rounded-lg border bg-card p-5">
      <CopyRow label={t('referralsPage.share.codeLabel')} value={summary.referral_code} copyLabel={t('referralsPage.share.copyCode')} />
      <CopyRow label={t('referralsPage.share.linkLabel')} value={summary.share_url} copyLabel={t('referralsPage.share.copyLink')} />
      <WhatsAppShare text={`${t('referralsPage.share.message')} ${summary.share_url}`} />
    </div>
  )
}
