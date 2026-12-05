import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { usePartners, type PartnerFilter } from '@/hooks/usePartners'
import { OfferRow } from './OfferRow'

export function PartnerList({ filter }: { filter: PartnerFilter }) {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = usePartners(filter)

  if (isPending) {
    return (
      <div role="status" aria-busy="true" className="space-y-6 motion-safe:animate-pulse">
        <span className="sr-only">{t('partnersPage.loading')}</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 border-t pt-5 first:border-t-0 first:pt-0">
            <div className="h-6 w-1/3 rounded-sm bg-muted" />
            <div className="h-4 w-2/3 rounded-sm bg-muted" />
          </div>
        ))}
      </div>
    )
  }
  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 py-4">
        <p className="text-sm">{t('partnersPage.error')}</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          {t('partnersPage.retry')}
        </Button>
      </div>
    )
  }
  if (data.offers.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">{t('partnersPage.empty')}</p>
  }
  return (
    <ul>
      {data.offers.map((offer) => (
        <OfferRow key={offer.id} offer={offer} />
      ))}
    </ul>
  )
}
