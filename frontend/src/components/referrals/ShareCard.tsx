import { MessageCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { ReferralSummary } from '@/types/models'
import { CopyRow } from './CopyRow'

export function ShareCard({ summary }: { summary: ReferralSummary }) {
  const { t } = useTranslation()
  const text = `${t('referralsPage.share.message')} ${summary.share_url}`
  const href = `https://wa.me/?text=${encodeURIComponent(text)}`

  return (
    <div className="space-y-5 rounded-lg border bg-card p-5">
      <CopyRow label={t('referralsPage.share.codeLabel')} value={summary.referral_code} copyLabel={t('referralsPage.share.copyCode')} />
      <CopyRow label={t('referralsPage.share.linkLabel')} value={summary.share_url} copyLabel={t('referralsPage.share.copyLink')} />
      <Button asChild>
        <a href={href} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden />
          {t('referralsPage.share.whatsapp')}
          <span className="sr-only">{t('referralsPage.share.newTab')}</span>
        </a>
      </Button>
    </div>
  )
}
