import { useTranslation } from 'react-i18next'

export function TransparencySection() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="privacy-transparency" className="border-t py-7">
      <h2 id="privacy-transparency" className="mb-4 text-xl font-semibold">
        {t('privacyPage.transparency.title')}
      </h2>
      <div className="space-y-5">
        {(['noSin', 'credit', 'visits'] as const).map((key) => (
          <div key={key} className="border-s-2 border-secondary ps-4">
            <h3 className="font-display text-base font-semibold">{t(`privacyPage.transparency.${key}.title`)}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t(`privacyPage.transparency.${key}.body`)}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
