import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { CategoryTabs, FILTERS } from '@/components/partners/CategoryTabs'
import { PartnerList } from '@/components/partners/PartnerList'
import type { PartnerFilter } from '@/hooks/usePartners'

export function PartnersPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const raw = params.get('category')
  const filter: PartnerFilter = FILTERS.includes(raw as PartnerFilter) && raw !== 'ALL' ? (raw as PartnerFilter) : 'ALL'

  return (
    <div>
      <h1 className="text-3xl font-semibold md:text-4xl">{t('partnersPage.title')}</h1>
      <p className="mt-2 text-muted-foreground">{t('partnersPage.subtitle')}</p>

      <aside aria-labelledby="partners-disclosure" className="mb-6 mt-6 border-s-2 border-accent ps-4">
        <h2 id="partners-disclosure" className="font-display text-base font-semibold">
          {t('partnersPage.disclosure.title')}
        </h2>
        <p className="mt-1 text-sm">{t('partnersPage.disclosure.body')}</p>
        <p className="mt-2 text-xs text-muted-foreground">{t('partnersPage.disclosure.demo')}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('partnersPage.privacy.note')}{' '}
          <Link
            to="/settings/privacy"
            className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-4"
          >
            {t('partnersPage.privacy.link')}
          </Link>
        </p>
      </aside>

      <CategoryTabs active={filter} />
      <div className="pt-2">
        <PartnerList filter={filter} />
      </div>
    </div>
  )
}
