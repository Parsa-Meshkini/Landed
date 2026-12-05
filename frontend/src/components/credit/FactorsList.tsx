import { Check, Minus, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ReadinessFactor } from '@/types/models'
import { formatNumber } from './format'

const ICON = { positive: Check, neutral: Minus, negative: TriangleAlert } as const
const TONE = { positive: 'text-success', neutral: 'text-muted-foreground', negative: 'text-destructive' } as const

const UTILIZATION_VALUES: Record<string, string> = {
  'Recent late payment': 'recentLate',
  'Secured line in good standing': 'securedGood',
  'No revolving credit line': 'noRevolving',
}

/** The API sends English `value` strings ("3 months", "Recent late payment"); show them localized. */
function localizedValue(factor: ReadinessFactor, locale: string, t: (k: string) => string): string {
  if (factor.key === 'utilization_health') {
    const key = UTILIZATION_VALUES[factor.value]
    return key ? t(`creditPage.factors.value.${key}`) : factor.value
  }
  const n = Number.parseInt(factor.value, 10)
  return Number.isNaN(n) ? factor.value : formatNumber(n, locale)
}

export function FactorsList({ factors }: { factors: ReadinessFactor[] }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  return (
    <ul className="divide-y rounded-lg border bg-card">
      {factors.map((factor) => {
        const Icon = ICON[factor.impact]
        return (
          <li key={factor.key} className="flex min-h-14 items-center gap-3 px-4 py-3">
            <Icon aria-hidden className={`size-4 shrink-0 ${TONE[factor.impact]}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t(`creditPage.factors.${factor.key}`, { defaultValue: t(factor.label_key) })}</p>
              <p className="tabular text-sm text-muted-foreground">{localizedValue(factor, locale, t)}</p>
            </div>
            <span className={`shrink-0 text-xs font-medium ${TONE[factor.impact]}`}>
              {t(`creditPage.factors.impact.${factor.impact}`)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
