import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useCreateReport } from '@/hooks/useReports'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'

type Days = 7 | 30
const OPTIONS: Days[] = [30, 7]

export function GenerateReportForm() {
  const { t } = useTranslation()
  const create = useCreateReport()
  const [days, setDays] = useState<Days>(30)
  const created = create.data
  const errorKey = create.error instanceof ApiError && create.error.code === 'PLUS_REQUIRED' ? 'PLUS_REQUIRED' : 'generic'

  return (
    <section aria-labelledby="reports-generate" className="rounded-lg border bg-card p-5 sm:p-6">
      <h2 id="reports-generate" className="text-xl font-semibold">{t('reportsPage.generate.title')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('reportsPage.generate.description')}</p>

      <form
        className="mt-5 space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          create.mutate(days)
        }}
      >
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('reportsPage.generate.expiry')}</legend>
          <div className="flex flex-wrap gap-3">
            {OPTIONS.map((option) => (
              <label
                key={option}
                className={cn(
                  'flex min-h-11 items-center gap-2 rounded-md border px-4 text-sm has-[:checked]:border-secondary has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
                )}
              >
                <input
                  type="radio"
                  name="expires_in_days"
                  value={option}
                  checked={days === option}
                  onChange={() => setDays(option)}
                  className="size-4 accent-navy"
                />
                {t('reportsPage.generate.days', { days: option })}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? t('reportsPage.generate.submitting') : t('reportsPage.generate.submit')}
          </Button>
          <p className="text-sm text-muted-foreground">
            {t('reportsPage.generate.hint')}{' '}
            <Link to="/credit" className="inline-flex min-h-11 items-center text-accent underline underline-offset-4">
              {t('reportsPage.generate.hintLink')}
            </Link>
          </p>
        </div>
      </form>

      <div role="status" aria-live="polite" className="mt-3 text-sm">
        {create.isSuccess && (
          <p className="text-success">
            {t('reportsPage.generate.success')}
            {created?.snapshot.total_payments === 0 && (
              <span className="mt-1 block text-muted-foreground">{t('reportsPage.generate.noHistory')}</span>
            )}
          </p>
        )}
      </div>
      {create.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">{t(`reportsPage.errors.${errorKey}`)}</p>
      )}
    </section>
  )
}
