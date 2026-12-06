import { Trash2, Undo2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { BudgetEntryOut } from '@/types/models'
import { formatCents } from './budget-utils'

interface Props {
  entries: BudgetEntryOut[]
  pending: BudgetEntryOut | null
  onDelete: (entry: BudgetEntryOut) => void
  onUndo: () => void
  deleteFailed: boolean
}

export function EntriesTable({ entries, pending, onDelete, onUndo, deleteFailed }: Props) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const name = (e: BudgetEntryOut) => e.label || t(`budgetPage.category.${e.category}`)

  return (
    <div>
      {entries.length === 0 ? (
        <div className="rounded-md border border-dashed p-6 text-center" data-testid="entries-empty">
          <p className="font-medium">{t('budgetPage.entries.empty')}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t('budgetPage.entries.emptyHint')}</p>
        </div>
      ) : (
        <table role="table" className="block w-full text-start text-sm md:table">
          <caption className="sr-only">{t('budgetPage.entries.caption')}</caption>
          <thead role="rowgroup" className="sr-only md:table-header-group md:not-sr-only">
            <tr role="row" className="border-b text-xs uppercase tracking-wider text-muted-foreground">
              <th scope="col" className="py-2 pe-3 text-start font-medium">{t('budgetPage.entries.colCategory')}</th>
              <th scope="col" className="py-2 pe-3 text-start font-medium">{t('budgetPage.entries.colLabel')}</th>
              <th scope="col" className="py-2 pe-3 text-end font-medium">{t('budgetPage.entries.colAmount')}</th>
              <th scope="col" className="w-12 py-2"><span className="sr-only">{t('budgetPage.entries.colActions')}</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="block md:table-row-group">
            {entries.map((e) => (
              <tr
                key={e.id}
                role="row"
                className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 border-b py-2 last:border-b-0 md:table-row md:py-0"
                data-testid="entry-row"
              >
                <td role="cell" className="col-start-1 font-medium md:table-cell md:py-2 md:pe-3">
                  {t(`budgetPage.category.${e.category}`)}
                  <span className="sr-only"> ({t(`budgetPage.form.${e.entry_type === 'INCOME' ? 'income' : 'expense'}`)})</span>
                </td>
                <td role="cell" className="col-start-1 row-start-2 text-muted-foreground md:table-cell md:py-2 md:pe-3">
                  {e.label ?? <span aria-hidden>—</span>}
                </td>
                <td
                  role="cell"
                  className={`tabular col-start-2 row-span-2 row-start-1 text-end md:table-cell md:py-2 md:pe-3 ${e.entry_type === 'INCOME' ? 'text-success' : ''}`}
                >
                  {e.entry_type === 'INCOME' ? '+' : '−'}
                  {formatCents(e.amount_cents, locale)}
                </td>
                <td role="cell" className="col-start-3 row-span-2 row-start-1 text-end md:table-cell md:py-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={t('budgetPage.entries.deleteLabel', { name: name(e) })}
                    onClick={() => onDelete(e)}
                    disabled={e.id.startsWith('pending-')}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div aria-live="polite" className="mt-3 empty:hidden">
        {pending && (
          <div role="status" className="flex items-center justify-between gap-3 rounded-md bg-secondary px-4 py-2 text-sm text-secondary-foreground">
            <span>{t('budgetPage.entries.removed', { name: name(pending) })}</span>
            <Button variant="ghost" size="sm" className="min-h-11 text-cream hover:bg-navy-2" onClick={onUndo}>
              <Undo2 aria-hidden className="rtl:-scale-x-100" />
              {t('budgetPage.entries.undo')}
            </Button>
          </div>
        )}
        {deleteFailed && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {t('budgetPage.entries.deleteFailed')}
          </p>
        )}
      </div>
    </div>
  )
}
