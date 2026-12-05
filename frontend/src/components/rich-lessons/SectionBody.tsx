import { useTranslation } from 'react-i18next'
import { parseBody, type RichSection } from '@/lib/rich-lessons'

/** One section: heading, paragraphs (or ordered steps) and a labelled "Do this" callout. */
export function SectionBody({ section, headingRef }: { section: RichSection; headingRef: React.Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation()
  return (
    <article className="max-w-[65ch]">
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl font-semibold outline-none md:text-3xl">
        {section.heading}
      </h2>
      <div className="mt-4 space-y-4 text-base leading-relaxed">
        {parseBody(section.body).map((block, i) =>
          block.type === 'p' ? (
            <p key={i}>{block.text}</p>
          ) : (
            <ol key={i} className="list-decimal space-y-2 ps-6">
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ol>
          ),
        )}
      </div>
      <aside className="mt-6 border-s-4 border-accent bg-paper px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">{t('richLesson.doThis')}</p>
        <p className="mt-1 text-base">{section.doThis}</p>
      </aside>
    </article>
  )
}
