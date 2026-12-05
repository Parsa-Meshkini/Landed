import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { MilestoneGroup } from '@/types/models'
import { cn } from '@/lib/utils'
import { MilestonePanel } from './MilestonePanel'
import { ProgressBar } from './ProgressBar'
import { useFormatters } from './useFormatters'

interface Props {
  groups: MilestoneGroup[]
  selected: string
  onSelect: (milestone: string) => void
  onToggle: (id: string, completed: boolean) => void
}

/** Mobile layout: one expandable section per milestone (one open at a time). */
export function MilestoneAccordion({ groups, selected, onSelect, onToggle }: Props) {
  const { t } = useTranslation()
  const { percent } = useFormatters()
  return (
    <div className="border-y">
      {groups.map((g) => {
        const open = g.milestone === selected
        const label = t(`checklist.milestone.${g.milestone}`)
        return (
          <section key={g.milestone} className="border-t first:border-t-0">
            <h2>
              <button
                type="button"
                id={`acc-${g.milestone}`}
                aria-expanded={open}
                aria-controls={`acc-panel-${g.milestone}`}
                onClick={() => onSelect(open ? '' : g.milestone)}
                className="flex min-h-11 w-full items-center gap-3 py-3 text-start"
              >
                <span className="min-w-0 flex-1 space-y-2">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-base font-semibold">{label}</span>
                    <span className="tabular shrink-0 text-xs text-muted-foreground">
                      {t('checklistPage.count', { completed: g.completed, total: g.total })}
                    </span>
                  </span>
                  <ProgressBar value={g.percent} label={`${label} ${percent(g.percent)}`} />
                </span>
                <ChevronDown
                  aria-hidden
                  className={cn('size-5 shrink-0 motion-safe:transition-transform', open && 'rotate-180')}
                />
              </button>
            </h2>
            <div id={`acc-panel-${g.milestone}`} role="region" aria-labelledby={`acc-${g.milestone}`} hidden={!open}>
              {open ? <MilestonePanel group={g} onToggle={onToggle} /> : null}
            </div>
          </section>
        )
      })}
    </div>
  )
}
