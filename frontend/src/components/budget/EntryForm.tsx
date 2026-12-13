import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAddEntry } from '@/hooks/useBudget'
import { ApiError } from '@/lib/api-client'
import type { BudgetCategory, BudgetEntryType } from '@/types/models'
import { amountPlaceholder, formatAmountInput, parseAmount } from '@/lib/amount'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, MAX_CENTS, PRESETS } from './budget-utils'

const selectClass =
  'h-11 w-full rounded-md border border-input bg-card px-3 text-base aria-[invalid=true]:border-destructive'

export function EntryForm({ month }: { month: string }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const add = useAddEntry(month)
  const amountRef = useRef<HTMLInputElement>(null)
  const [type, setType] = useState<BudgetEntryType>('EXPENSE')
  const [category, setCategory] = useState<BudgetCategory>('RENT')
  const [amount, setAmount] = useState('')
  const [label, setLabel] = useState('')
  // Bumped by a quick-add button so the prefilled amount is selected and can be overwritten by typing.
  const [presetTick, setPresetTick] = useState(0)
  const [amountError, setAmountError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (presetTick === 0) return
    amountRef.current?.focus()
    amountRef.current?.select()
  }, [presetTick])

  const categories = type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  function changeType(next: BudgetEntryType) {
    setType(next)
    setCategory(next === 'INCOME' ? 'INCOME' : 'RENT')
  }

  function applyPreset(id: string) {
    const preset = PRESETS.find((p) => p.id === id)
    if (!preset) return
    setType('EXPENSE')
    setCategory(preset.category)
    setLabel(t(`budgetPage.presets.${id}.label`))
    setAmount(formatAmountInput(preset.typical * 100, locale))
    setAmountError(null)
    setDone(false)
    setPresetTick((n) => n + 1)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setDone(false)
    setFormError(null)
    const cents = parseAmount(amount, locale)
    if (amount.trim() === '') return setAmountError(t('budgetPage.form.errors.amountRequired'))
    if (cents === null) return setAmountError(t('budgetPage.form.errors.amountInvalid'))
    if (cents <= 0) return setAmountError(t('budgetPage.form.errors.amountPositive'))
    if (cents > MAX_CENTS) return setAmountError(t('budgetPage.form.errors.amountMax', { max: MAX_CENTS }))
    setAmountError(null)
    add.mutate(
      { month, category, entry_type: type, amount_cents: cents, label: label.trim() || undefined },
      {
        onSuccess: () => {
          setAmount('')
          setLabel('')
          setDone(true)
          amountRef.current?.focus()
        },
        onError: (error) =>
          setFormError(
            error instanceof ApiError && error.code === 'INVALID_BUDGET_ENTRY'
              ? t('budgetPage.form.errors.invalidCombo')
              : t('budgetPage.form.errors.generic'),
          ),
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5" aria-label={t('budgetPage.form.title')}>
      <div>
        <p id="preset-label" className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t('budgetPage.form.presets')}
        </p>
        <ul aria-labelledby="preset-label" className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <li key={p.id}>
              <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => applyPreset(p.id)}>
                {t(`budgetPage.presets.${p.id}.name`)}
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-1.5 text-sm font-medium">{t('budgetPage.form.type')}</legend>
        {(['EXPENSE', 'INCOME'] as const).map((value) => (
          <label
            key={value}
            className={`flex min-h-11 items-center justify-center rounded-md border px-3 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring ${
              type === value ? 'border-secondary bg-secondary text-secondary-foreground' : 'bg-card'
            }`}
          >
            <input
              type="radio"
              name="entry-type"
              value={value}
              checked={type === value}
              onChange={() => changeType(value)}
              className="sr-only"
            />
            {t(`budgetPage.form.${value === 'INCOME' ? 'income' : 'expense'}`)}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="budget-category">{t('budgetPage.form.category')}</Label>
          <select
            id="budget-category"
            className={selectClass}
            value={category}
            onChange={(e) => setCategory(e.target.value as BudgetCategory)}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {t(`budgetPage.category.${c}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="budget-amount">{t('budgetPage.form.amount')}</Label>
          <Input
            id="budget-amount"
            ref={amountRef}
            inputMode="decimal"
            autoComplete="off"
            dir="ltr"
            className="tabular text-start"
            placeholder={amountPlaceholder(0, locale)}
            value={amount}
            aria-invalid={amountError ? true : undefined}
            aria-describedby={amountError ? 'budget-amount-error' : undefined}
            onChange={(e) => {
              setAmount(e.target.value)
              setAmountError(null)
            }}
          />
          {amountError && (
            <p id="budget-amount-error" role="alert" className="text-sm text-destructive">
              {amountError}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="budget-label">
          {t('budgetPage.form.label')} <span className="font-normal text-muted-foreground">({t('budgetPage.form.optional')})</span>
        </Label>
        <Input id="budget-label" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t('budgetPage.form.labelPlaceholder')} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={add.isPending}>
          <Plus aria-hidden />
          {t('budgetPage.form.add')}
        </Button>
        <p role="status" className="text-sm text-success empty:hidden">
          {done ? t('budgetPage.form.added') : ''}
        </p>
      </div>
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
    </form>
  )
}
