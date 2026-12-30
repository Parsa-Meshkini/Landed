import { MessageCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function WhatsAppShare({ text }: { text: string }) {
  const { t } = useTranslation()
  return (
    <Button asChild>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
        <MessageCircle aria-hidden />
        {t('referralsPage.share.whatsapp')}
        <span className="sr-only">{t('referralsPage.share.newTab')}</span>
      </a>
    </Button>
  )
}
