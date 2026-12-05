import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'

interface SectionProps {
  id: string
  title: string
  /** Marks the section's figures as sample data (Free preview). */
  sample?: boolean
  children: ReactNode
}

export function Section({ id, title, sample, children }: SectionProps) {
  const { t } = useTranslation()
  return (
    <section aria-labelledby={id} className="border-t py-7">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={id} className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </h2>
        {sample ? <Badge variant="outline">{t('creditPage.preview.sample')}</Badge> : null}
      </div>
      {children}
    </section>
  )
}
