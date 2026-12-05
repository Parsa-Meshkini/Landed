import type { ReactNode } from 'react'

export function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t py-8 first:border-t-0 first:pt-0">
      <h2 id={`${id}-title`} className="font-display text-xl font-semibold">
        {title}
      </h2>
      {description && <p className="mb-5 mt-1 text-sm text-muted-foreground">{description}</p>}
      {!description && <div className="mb-5" />}
      {children}
    </section>
  )
}
