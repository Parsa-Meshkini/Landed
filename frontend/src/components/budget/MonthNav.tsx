import { ChevronLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { currentMonth, formatMonth, shiftMonth } from './budget-utils'

export function MonthNav({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const { t, i18n } = useTranslation()
  const isCurrent = month === currentMonth()
  return (
    <nav aria-label={t('budgetPage.month.nav')} className="flex items-center gap-1">
      <Button variant="outline" size="icon" className="size-11" aria-label={t('budgetPage.month.prev')} onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft aria-hidden className="rtl:rotate-180" />
      </Button>
      <p aria-live="polite" className="min-w-36 px-2 text-center font-display text-base font-semibold">
        {formatMonth(month, i18n.language)}
      </p>
      <Button variant="outline" size="icon" className="size-11" aria-label={t('budgetPage.month.next')} onClick={() => onChange(shiftMonth(month, 1))}>
        <ChevronLeft aria-hidden className="rotate-180 rtl:rotate-0" />
      </Button>
      {!isCurrent && (
        <Button variant="ghost" className="ms-1 text-accent" onClick={() => onChange(currentMonth())}>
          {t('budgetPage.month.today')}
        </Button>
      )}
    </nav>
  )
}
