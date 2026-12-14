import { useTranslation } from 'react-i18next'
import { PLAN_PRICE_CENTS } from '@/lib/prices'

const rows = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'] as const

export function ComparisonTable() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="compare-title" className="border-t">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <h2 id="compare-title" className="max-w-2xl text-3xl font-bold sm:text-4xl">
          {t('marketing.compare.title')}
        </h2>
        <p className="mt-4 max-w-2xl text-muted-foreground">{t('marketing.compare.intro')}</p>
        <div
          role="region"
          aria-labelledby="compare-title"
          tabIndex={0}
          className="mt-8 overflow-x-auto rounded-md border bg-card"
        >
          <table className="w-full min-w-[40rem] border-collapse text-start text-sm">
            <caption className="sr-only">{t('marketing.compare.caption')}</caption>
            <thead>
              <tr className="border-b">
                <th scope="col" className="p-4 text-start font-medium text-muted-foreground">
                  {t('marketing.compare.feature')}
                </th>
                <th scope="col" className="bg-muted p-4 text-start font-display text-base font-bold">
                  {t('marketing.compare.landed')}
                </th>
                <th scope="col" className="p-4 text-start font-medium">
                  {t('marketing.compare.banks')}
                </th>
                <th scope="col" className="p-4 text-start font-medium">
                  {t('marketing.compare.apps')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row} className="border-b last:border-b-0">
                  <th scope="row" className="p-4 text-start font-medium">
                    {t(`marketing.compare.${row}.label`)}
                  </th>
                  <td className="bg-muted p-4 font-semibold">{t(`marketing.compare.${row}.landed`, { price: PLAN_PRICE_CENTS.plus })}</td>
                  <td className="p-4 text-muted-foreground">{t(`marketing.compare.${row}.banks`)}</td>
                  <td className="p-4 text-muted-foreground">{t(`marketing.compare.${row}.apps`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
