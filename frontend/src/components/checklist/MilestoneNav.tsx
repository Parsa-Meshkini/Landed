import { useTranslation } from 'react-i18next'
import type { MilestoneGroup } from '@/types/models'
import { cn } from '@/lib/utils'
import { ProgressBar } from './ProgressBar'
import { useFormatters } from './useFormatters'
import { localizeNumber } from '@/lib/i18n-format'

interface Props {
  groups: MilestoneGroup[]
  selected: string
  onSelect: (milestone: string) => void
}

/** Desktop stepper: one row per milestone with its own progress. */
export function MilestoneNav({ groups, selected, onSelect }: Props) {
  const { t, i18n } = useTranslation()
  const { percent } = useFormatters()
  return (
    <nav aria-label={t('checklistPage.stepperLabel')}>
      <ol className="space-y-1">
        {groups.map((g, index) => {
          const active = g.milestone === selected
          const label = t(`checklist.milestone.${g.milestone}`)
          return (
            <li key={g.milestone}>
              <button
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => onSelect(g.milestone)}
                className={cn(
                  'flex min-h-11 w-full flex-col gap-1.5 border-s-2 px-3 py-2.5 text-start transition-colors hover:bg-muted',
                  active ? 'border-accent bg-muted' : 'border-border',
                )}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">
                    <span className="tabular text-muted-foreground">{localizeNumber(index + 1, i18n.resolvedLanguage ?? 'en')}. </span>
                    {label}
                  </span>
                  <span className="tabular shrink-0 text-xs text-muted-foreground">
                    {t('checklistPage.count', { completed: g.completed, total: g.total })}
                  </span>
                </span>
                <ProgressBar value={g.percent} label={`${label} ${percent(g.percent)}`} />
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
