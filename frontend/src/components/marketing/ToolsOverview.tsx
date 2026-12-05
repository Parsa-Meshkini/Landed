import { useTranslation } from 'react-i18next'

const tools = ['checklist', 'lessons', 'credit'] as const

export function ToolsOverview() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="tools-title" className="border-t">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <h2 id="tools-title" className="max-w-2xl text-3xl font-bold sm:text-4xl">
          {t('marketing.tools.title')}
        </h2>
        <ol className="mt-10 divide-y border-y">
          {tools.map((tool, index) => (
            <li key={tool} className="grid gap-2 py-6 md:grid-cols-12 md:gap-8 md:py-8">
              <span className="font-display text-sm font-semibold text-muted-foreground md:col-span-1">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="text-xl font-semibold md:col-span-4">{t(`marketing.tools.${tool}.title`)}</h3>
              <p className="text-muted-foreground md:col-span-6 md:col-start-7">
                {t(`marketing.tools.${tool}.body`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
