import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { ChecklistSkeleton } from '@/components/checklist/ChecklistSkeleton'
import { MilestoneAccordion } from '@/components/checklist/MilestoneAccordion'
import { MilestoneNav } from '@/components/checklist/MilestoneNav'
import { MilestonePanel } from '@/components/checklist/MilestonePanel'
import { ProgressBar } from '@/components/checklist/ProgressBar'
import { useFormatters } from '@/components/checklist/useFormatters'
import { useIsDesktop } from '@/components/checklist/useIsDesktop'
import { Button } from '@/components/ui/button'
import { useChecklist, useToggleChecklistItem } from '@/hooks/useChecklist'
import type { ChecklistResponse } from '@/types/models'

/** `?milestone=` wins when valid; else open at `focus_milestone`, then the first open from there. */
function resolveSelected(data: ChecklistResponse, param: string | null, desktop: boolean): string {
  const valid = data.milestones.some((g) => g.milestone === param)
  if (param !== null && valid) return param
  if (param === '' && !desktop) return ''
  const focusIndex = data.milestones.findIndex((g) => g.milestone === data.focus_milestone)
  const fromFocus = focusIndex >= 0 ? data.milestones.slice(focusIndex) : data.milestones
  const firstOpen = fromFocus.find((g) => g.completed < g.total)
  return (firstOpen ?? data.milestones[focusIndex] ?? data.milestones[0])?.milestone ?? ''
}

export function ChecklistPage() {
  const { t } = useTranslation()
  const { percent } = useFormatters()
  const desktop = useIsDesktop()
  const [params, setParams] = useSearchParams()
  const { data, isPending, isError, refetch } = useChecklist()
  const toggle = useToggleChecklistItem()

  const select = (milestone: string) => {
    toggle.reset()
    setParams({ milestone }, { replace: true })
  }
  const onToggle = (id: string, completed: boolean) => toggle.mutate({ id, completed })

  let body
  if (isPending) {
    body = <ChecklistSkeleton />
  } else if (isError) {
    body = (
      <div role="alert" className="flex min-h-40 flex-col items-start justify-center gap-3">
        <p className="text-sm">{t('checklistPage.error')}</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          {t('checklistPage.retry')}
        </Button>
      </div>
    )
  } else if (data.total === 0) {
    body = <p className="py-8 text-sm text-muted-foreground">{t('checklistPage.empty')}</p>
  } else {
    const selected = resolveSelected(data, params.get('milestone'), desktop)
    const group = data.milestones.find((g) => g.milestone === selected)
    const overallLabel = t('checklistPage.overall')
    body = (
      <>
        <section aria-label={overallLabel} className="mb-8">
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-display text-4xl font-semibold tabular">{percent(data.overall_percent)}</p>
            <p className="tabular text-sm text-muted-foreground">
              {t('checklistPage.overallCount', { completed: data.completed, total: data.total })}
            </p>
          </div>
          <ProgressBar value={data.overall_percent} label={overallLabel} className="mt-3" />
          {data.completed === data.total ? (
            <p className="mt-3 text-sm font-medium text-success">{t('checklistPage.allDone')}</p>
          ) : null}
        </section>

        {toggle.isError ? (
          <div role="alert" className="mb-6 flex items-start justify-between gap-3 border-s-2 border-destructive bg-muted px-3 py-2">
            <p className="py-2 text-sm">{t('checklistPage.saveError')}</p>
            <Button variant="ghost" size="icon" aria-label={t('checklistPage.dismiss')} onClick={() => toggle.reset()}>
              <X aria-hidden />
            </Button>
          </div>
        ) : null}

        {desktop ? (
          <div className="grid grid-cols-[15rem_1fr] gap-8 xl:grid-cols-[18rem_1fr] xl:gap-10">
            <MilestoneNav groups={data.milestones} selected={selected} onSelect={select} />
            <section aria-labelledby="cl-heading">
              <h2 id="cl-heading" className="mb-1 font-display text-xl font-semibold">
                {t(`checklist.milestone.${selected}`)}
              </h2>
              {group ? <MilestonePanel group={group} onToggle={onToggle} /> : null}
            </section>
          </div>
        ) : (
          <MilestoneAccordion groups={data.milestones} selected={selected} onSelect={select} onToggle={onToggle} />
        )}
      </>
    )
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold md:text-4xl">{t('nav.checklist')}</h1>
      <p className="mb-8 mt-2 text-muted-foreground">{t('checklistPage.subtitle')}</p>
      {body}
    </div>
  )
}
