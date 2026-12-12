import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { amountPlaceholder, formatAmountInput, parseAmount } from '@/lib/amount'
import { formatCents, formatPercent, utilizationBand, type UtilizationBand } from './budget-utils'

const BAND_STYLE: Record<UtilizationBand, { icon: typeof CircleCheck; box: string }> = {
  good: { icon: CircleCheck, box: 'border-success bg-success-soft text-success' },
  watch: { icon: TriangleAlert, box: 'border-navy-3 bg-muted text-foreground' },
  high: { icon: CircleAlert, box: 'border-destructive bg-muted text-destructive' },
}

export function CreditUtilization() {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const id = useId()
  const [balance, setBalance] = useState('')
  const [limit, setLimit] = useState('')

  const balanceCents = balance.trim() === '' ? 0 : parseAmount(balance, locale)
  const limitCents = parseAmount(limit, locale)
  const balanceBad = balanceCents === null
  const limitBad = limit.trim() !== '' && (limitCents === null || limitCents === 0)
  const ready = !balanceBad && limitCents !== null && limitCents > 0
  const percent = ready ? ((balanceCents ?? 0) / limitCents) * 100 : 0
  const band = utilizationBand(percent)
  const Icon = BAND_STYLE[band].icon
  const slider = Math.min(100, Math.round(percent))

  function onSlide(value: number) {
    if (!ready) return
    setBalance(formatAmountInput(Math.round((limitCents * value) / 100), locale))
  }

  // Largest balance that still reports as under 30% of the limit.
  const targetCents = ready ? Math.ceil(limitCents * 0.3) - 1 : 0

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-balance`}>{t('budgetPage.credit.balance')}</Label>
            <Input
              id={`${id}-balance`}
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              className="tabular text-start"
              placeholder={amountPlaceholder(0, locale)}
              value={balance}
              aria-invalid={balanceBad ? true : undefined}
              onChange={(e) => setBalance(e.target.value)}
            />
            {balanceBad && <p role="alert" className="text-sm text-destructive">{t('budgetPage.form.errors.amountInvalid')}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-limit`}>{t('budgetPage.credit.limit')}</Label>
            <Input
              id={`${id}-limit`}
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              className="tabular text-start"
              placeholder={amountPlaceholder(100_000, locale)}
              value={limit}
              aria-invalid={limitBad ? true : undefined}
              onChange={(e) => setLimit(e.target.value)}
            />
            {limitBad && <p role="alert" className="text-sm text-destructive">{t('budgetPage.credit.limitInvalid')}</p>}
          </div>
        </div>
        <div>
          <Label htmlFor={`${id}-slider`}>{t('budgetPage.credit.slider')}</Label>
          <div className="flex h-11 items-center">
            <input
              id={`${id}-slider`}
              type="range"
              min={0}
              max={100}
              step={1}
              dir="ltr"
              value={slider}
              disabled={!ready}
              onChange={(e) => onSlide(Number(e.target.value))}
              aria-valuetext={ready ? formatPercent(percent / 100, locale, 0) : undefined}
              className="w-full accent-secondary"
            />
          </div>
          <div aria-hidden className="tabular flex justify-between text-xs text-muted-foreground" dir="ltr">
            <span>0%</span>
            <span>30%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </div>
      </div>

      <div aria-live="polite" data-testid="credit-result">
        {ready ? (
          <div className="space-y-3">
            <p className="tabular font-display text-4xl font-semibold" data-testid="utilization-percent">
              {formatPercent(percent / 100, locale, 1)}
            </p>
            <div className={`flex items-start gap-2 rounded-md border p-3 ${BAND_STYLE[band].box}`} data-testid="utilization-band">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-medium">{t(`budgetPage.credit.band.${band}`)}</p>
                <p className="mt-0.5 text-sm text-foreground">{t(`budgetPage.credit.effect.${band}`)}</p>
              </div>
            </div>
            <p className="text-sm" data-testid="utilization-target">
              {percent < 30
                ? t('budgetPage.credit.underAlready', { room: formatCents(Math.max(targetCents - (balanceCents ?? 0), 0), locale) })
                : t('budgetPage.credit.target', {
                    target: formatCents(Math.max(targetCents, 0), locale),
                    pay: formatCents(Math.max((balanceCents ?? 0) - targetCents, 0), locale),
                  })}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground" data-testid="utilization-hint">
            {t('budgetPage.credit.hint')}
          </p>
        )}
        <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">{t('budgetPage.credit.note')}</p>
      </div>
    </div>
  )
}
