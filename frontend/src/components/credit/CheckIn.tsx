import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useLogCreditPayment } from '@/hooks/useCreditOverview'
import type { CreditAccountOut, CreditPaymentOut, PaymentStatus } from '@/types/models'
import { currentPeriod, errorMessage, formatCents, formatMonth } from './format'

export function CheckIn({ accounts, payments }: { accounts: CreditAccountOut[]; payments: CreditPaymentOut[] }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const log = useLogCreditPayment()
  const period = currentPeriod()
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const active = accounts.filter((a) => a.active)

  function submit(account: CreditAccountOut, status: Extract<PaymentStatus, 'ON_TIME' | 'LATE'>) {
    setNotice(null)
    log.mutate(
      { credit_account_id: account.id, period_month: period, amount_cents: account.monthly_amount_cents, status },
      {
        onSuccess: () => setNotice({ kind: 'ok', text: t(status === 'LATE' ? 'creditPage.checkin.successLate' : 'creditPage.checkin.success') }),
        onError: (err) => setNotice({ kind: 'error', text: errorMessage(t, err) }),
      },
    )
  }

  if (active.length === 0) {
    return <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">{t('creditPage.checkin.none')}</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t('creditPage.checkin.forMonth', { month: formatMonth(period, locale) })}</p>
      <ul className="divide-y rounded-lg border bg-card">
        {active.map((a) => {
          const logged = payments.find((p) => p.credit_account_id === a.id && p.period_month === period)
          return (
            <li key={a.id} className="space-y-3 px-4 py-4" data-testid="credit-checkin">
              <div>
                <p className="text-sm font-medium">{a.provider_name}</p>
                <p className="tabular text-sm text-muted-foreground">
                  {t('creditPage.accounts.perMonth', { amount: formatCents(a.monthly_amount_cents, locale) })}
                </p>
              </div>
              {logged ? (
                <p className="flex items-center gap-2 text-sm font-medium text-success">
                  <Check aria-hidden className="size-4" />
                  {t('creditPage.checkin.logged')} · {t(`creditPage.checkin.status${logged.status}`)}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button variant="secondary" disabled={Boolean(logged) || log.isPending} onClick={() => submit(a, 'ON_TIME')}>
                  {t('creditPage.checkin.paid')}
                </Button>
                {!logged ? (
                  <Button variant="link" className="min-h-11" disabled={log.isPending} onClick={() => submit(a, 'LATE')}>
                    {t('creditPage.checkin.late')}
                  </Button>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="max-w-prose text-xs text-muted-foreground">{t('creditPage.checkin.lateHelp')}</p>
      <div role="status" aria-live="polite" className="min-h-5 text-sm">
        {notice ? <p className={notice.kind === 'ok' ? 'text-success' : 'text-destructive'}>{notice.text}</p> : null}
      </div>
    </div>
  )
}

export function PaymentHistory({ accounts, payments }: { accounts: CreditAccountOut[]; payments: CreditPaymentOut[] }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  if (payments.length === 0) return <p className="text-sm text-muted-foreground">{t('creditPage.history.empty')}</p>
  const names = new Map(accounts.map((a) => [a.id, a.provider_name]))
  return (
    <ul className="divide-y rounded-lg border bg-card">
      {payments.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <span>
            <span className="font-medium">{formatMonth(p.period_month, locale)}</span>
            <span className="text-muted-foreground"> · {names.get(p.credit_account_id) ?? ''}</span>
          </span>
          <span className="tabular flex items-center gap-3">
            {formatCents(p.amount_cents, locale)}
            <span className={p.status === 'LATE' ? 'font-medium text-destructive' : 'font-medium text-success'}>
              {t(`creditPage.checkin.status${p.status}`)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
