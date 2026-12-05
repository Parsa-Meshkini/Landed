import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { RichSection } from '@/lib/rich-lessons'

interface Props {
  sections: RichSection[]
  current: number
  seen: number[]
  onSelect: (index: number) => void
}

/** Sticky section list for desktop. Native buttons: keyboard-focusable, current marked with aria-current. */
export function SectionNav({ sections, current, seen, onSelect }: Props) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('richLesson.sectionsLabel')} className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
      <ol className="space-y-1 border-s ps-0">
        {sections.map((s, i) => (
          <li key={s.heading}>
            <button
              type="button"
              onClick={() => onSelect(i)}
              aria-current={i === current ? 'step' : undefined}
              className={cn(
                '-ms-px flex min-h-11 w-full items-start gap-2 border-s-2 py-2 pe-2 ps-3 text-start text-sm hover:bg-muted',
                i === current ? 'border-accent font-semibold text-foreground' : 'border-transparent text-muted-foreground',
              )}
            >
              <span className="flex-1">{s.heading}</span>
              {seen.includes(i) ? (
                <>
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  <span className="sr-only">{t('richLesson.seen')}</span>
                </>
              ) : null}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
