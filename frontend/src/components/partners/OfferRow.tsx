import { ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePartnerClick } from '@/hooks/usePartners'
import type { PartnerOfferOut } from '@/types/models'

/** Only ever hand http(s) URLs to the browser. */
function safeHref(url: string): string | undefined {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:' ? url : undefined
  } catch {
    return undefined
  }
}

export function OfferRow({ offer }: { offer: PartnerOfferOut }) {
  const { t } = useTranslation()
  const click = usePartnerClick(offer.id)
  const href = safeHref(offer.cta_url)

  return (
    <li className="flex flex-col gap-4 border-t py-5 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="font-display text-lg font-semibold">{offer.name}</h3>
          {offer.featured && <Badge variant="neutral">{t('partnersPage.offer.featured')}</Badge>}
          {offer.sponsored && <Badge variant="outline">{t('partnersPage.offer.sponsored')}</Badge>}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t(offer.tagline_key)}</p>
        {click.isError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {t('partnersPage.offer.clickError')}
          </p>
        )}
      </div>
      {href && (
        <Button asChild variant="outline" className="shrink-0 self-start sm:self-center">
          {/*
            Click logging is deliberately NOT a gate in front of navigation. A real
            <a target="_blank"> opens the tab straight from the user's gesture, so popup
            blockers never fire (an await before window.open would lose the gesture), and a
            failing or slow click endpoint can never strand the user. onClick fires the
            attribution POST in parallel: the current page stays alive (the offer opens in a new
            tab) so the request completes. The mutation state drives the pending label and the
            inline error. `redirect_url` equals the offer's `cta_url` by contract, so the link
            target is known up front.
          */}
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('partnersPage.offer.visitFor', { name: offer.name })} (${t('partnersPage.offer.newTab')})`}
            aria-busy={click.isPending}
            onClick={() => click.mutate()}
          >
            {click.isPending ? t('partnersPage.offer.opening') : t('partnersPage.offer.visit')}
            <ExternalLink aria-hidden className="rtl:-scale-x-100" />
          </a>
        </Button>
      )}
    </li>
  )
}
