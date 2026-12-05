import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import type { PartnerFilter } from '@/hooks/usePartners'

export const FILTERS: PartnerFilter[] = ['ALL', 'BANK', 'TELECOM', 'LANDLORD']

/** Links (not buttons): each view is a shareable `?category=` URL. */
export function CategoryTabs({ active }: { active: PartnerFilter }) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('partnersPage.tabs.label')} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b">
        {FILTERS.map((f) => (
          <li key={f}>
            <Link
              to={f === 'ALL' ? '/partners' : `/partners?category=${f}`}
              aria-current={f === active ? 'page' : undefined}
              className={cn(
                '-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium',
                f === active
                  ? 'border-accent text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {t(`partnersPage.tabs.${f}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
