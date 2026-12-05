import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { getRichLesson, STEP_TO_RICH_LESSON } from '@/lib/rich-lessons'
import type { ChecklistItem } from '@/types/models'
import { partnerCategoryFor } from './partnerLinks'
import { StepGuide } from './StepGuide'

const linkClass =
  'inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent underline-offset-4 hover:underline'

export function ChecklistItemRow({ item, onToggle }: { item: ChecklistItem; onToggle: (completed: boolean) => void }) {
  const { t } = useTranslation()
  const category = partnerCategoryFor(item.slug)
  const richSlug = STEP_TO_RICH_LESSON[item.slug]
  const lessonPath = richSlug && getRichLesson(richSlug) ? `/learn/guide/${richSlug}` : item.linked_lesson_slug ? `/learn/${item.linked_lesson_slug}` : null
  const titleId = `cl-title-${item.id}`
  const descId = `cl-desc-${item.id}`

  return (
    <li className="flex items-start gap-1 border-t py-3 first:border-t-0">
      <label htmlFor={`cl-${item.id}`} className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          id={`cl-${item.id}`}
          type="checkbox"
          checked={item.completed}
          onChange={(e) => onToggle(e.target.checked)}
          aria-labelledby={titleId}
          aria-describedby={descId}
          className="size-5 cursor-pointer accent-secondary"
        />
      </label>
      <div className="min-w-0 flex-1 pt-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3
            id={titleId}
            className={`font-display text-base font-semibold ${item.completed ? 'text-muted-foreground line-through' : ''}`}
          >
            {t(item.title_key)}
          </h3>
          <span className="tabular text-xs text-muted-foreground">
            {t('checklistPage.minutes', { count: item.est_minutes })}
          </span>
        </div>
        <p id={descId} className="mt-1 text-sm text-muted-foreground">
          {t(item.desc_key)}
        </p>
        {item.why_order_key ? (
          <div className="mt-3 border-s-2 border-accent bg-muted/60 px-3 py-2">
            <p className="text-xs font-medium uppercase tracking-wider text-accent">{t('checklistPage.whyTitle')}</p>
            <p className="mt-1 text-sm">{t(item.why_order_key)}</p>
          </div>
        ) : null}
        {lessonPath || category ? (
          <div className="mt-1 flex flex-wrap gap-x-5">
            {lessonPath ? (
              <Link to={lessonPath} className={linkClass}>
                {t('checklistPage.openLesson')}
                <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
              </Link>
            ) : null}
            {category ? (
              <Link to={`/partners?category=${category}`} className={linkClass}>
                {t(`checklistPage.partner.${category}`)}
                <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
              </Link>
            ) : null}
          </div>
        ) : null}
        <StepGuide slug={item.slug} />
      </div>
    </li>
  )
}
