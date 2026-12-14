import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { amountPlaceholder, formatAmountInput, parseAmount } from '@/lib/amount'
import type { CreditAccountOut, CreditAccountType } from '@/types/models'
import { CARRIERS, SECURED_PROVIDER, SECURED_STEPS } from './constants'
import { formatCents } from './format'

export interface AccountValues {
  provider_name: string
  monthly_amount_cents: number
  billing_day: number
}

interface Props {
  type: CreditAccountType
  /** When set, the form edits this account instead of creating one. */
  account?: CreditAccountOut
  pending: boolean
  error: string | null
  onSubmit: (values: AccountValues) => void
  onCancel: () => void
}

const selectClass =
  'h-11 w-full rounded-md border border-input bg-card px-3 text-base disabled:opacity-50 aria-[invalid=true]:border-destructive'

export function AccountForm({ type, account, pending, error, onSubmit, onCancel }: Props) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const phone = type === 'PHONE_BILL'
  const [carrier, setCarrier] = useState(account?.provider_name ?? '')
  const [amount, setAmount] = useState(account ? formatAmountInput(account.monthly_amount_cents, locale) : '')
  const [steps, setSteps] = useState(String(account?.monthly_amount_cents ?? SECURED_STEPS[0]))
  const [day, setDay] = useState(String(account?.billing_day ?? 1))
  const [fieldError, setFieldError] = useState<'carrier' | 'amount' | null>(null)

  const securedOptions = account && !SECURED_STEPS.includes(account.monthly_amount_cents)
    ? [...SECURED_STEPS, account.monthly_amount_cents].sort((a, b) => a - b)
    : SECURED_STEPS

  function submit(e: FormEvent) {
    e.preventDefault()
    const cents = phone ? (parseAmount(amount, locale) ?? Number.NaN) : Number.parseInt(steps, 10)
    if (phone && !carrier) return setFieldError('carrier')
    if (!Number.isFinite(cents) || cents < 100 || cents > 100_000) return setFieldError('amount')
    setFieldError(null)
    onSubmit({
      provider_name: phone ? carrier : (account?.provider_name ?? SECURED_PROVIDER),
      monthly_amount_cents: cents,
      billing_day: Math.min(28, Math.max(1, Number.parseInt(day, 10) || 1)),
    })
  }

  const title = account
    ? t('creditPage.accounts.form.titleEdit', { name: account.provider_name })
    : t(phone ? 'creditPage.accounts.form.titlePhone' : 'creditPage.accounts.form.titleSecured')
  const id = `acct-${account?.id ?? type}`

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg border bg-card p-5" aria-label={title}>
      <h3 className="font-display text-base font-semibold">{title}</h3>

      {phone ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-carrier`}>{t('creditPage.accounts.form.carrier')}</Label>
          <select
            id={`${id}-carrier`}
            className={selectClass}
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            aria-invalid={fieldError === 'carrier'}
            aria-describedby={fieldError === 'carrier' ? `${id}-carrier-err` : undefined}
          >
            <option value="">{t('creditPage.accounts.form.carrierPlaceholder')}</option>
            {CARRIERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {fieldError === 'carrier' ? (
            <p id={`${id}-carrier-err`} role="alert" className="text-sm text-destructive">
              {t('creditPage.errors.carrier')}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-amount`}>
            {t(phone ? 'creditPage.accounts.form.monthlyPhone' : 'creditPage.accounts.form.monthlySecured')}
          </Label>
          {phone ? (
            <Input
              id={`${id}-amount`}
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              placeholder={amountPlaceholder(0, locale)}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={fieldError === 'amount'}
              aria-describedby={fieldError === 'amount' ? `${id}-amount-err` : undefined}
              className="tabular text-start"
            />
          ) : (
            <select id={`${id}-amount`} className={`${selectClass} tabular`} value={steps} onChange={(e) => setSteps(e.target.value)} aria-describedby={`${id}-amount-help`}>
              {securedOptions.map((c) => (
                <option key={c} value={c}>
                  {formatCents(c, locale)}
                </option>
              ))}
            </select>
          )}
          {!phone ? (
            <p id={`${id}-amount-help`} className="text-xs text-muted-foreground">
              {t('creditPage.accounts.form.securedHelp', {
                min: SECURED_STEPS[0],
                max: SECURED_STEPS.at(-1),
                step: SECURED_STEPS[1] - SECURED_STEPS[0],
              })}
            </p>
          ) : null}
          {fieldError === 'amount' ? (
            <p id={`${id}-amount-err`} role="alert" className="text-sm text-destructive">
              {t('creditPage.errors.amount')}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-day`}>{t('creditPage.accounts.form.billingDay')}</Label>
          <Input
            id={`${id}-day`}
            type="number"
            inputMode="numeric"
            min={1}
            max={28}
            step={1}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="tabular"
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t('creditPage.accounts.form.saving') : t(account ? 'creditPage.accounts.form.saveEdit' : 'creditPage.accounts.form.save')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          {t('creditPage.accounts.form.cancel')}
        </Button>
      </div>
    </form>
  )
}
