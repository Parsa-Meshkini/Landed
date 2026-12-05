import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { CampusPassBreakdown, PartnerClickCount, ReferralBreakdown } from '@/types/models'

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t py-7">
      <h2 id={id} className="mb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

const cell = 'px-3 py-3 text-start'

export function CampusPassTable({ rows }: { rows: CampusPassBreakdown[] }) {
  const { t } = useTranslation()
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t('adminPage.campus.empty')}</p>
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <caption className="sr-only">{t('adminPage.campus.title')}</caption>
        <thead className="border-b text-muted-foreground">
          <tr>
            <th scope="col" className={cell}>{t('adminPage.campus.code')}</th>
            <th scope="col" className={cell}>{t('adminPage.campus.school')}</th>
            <th scope="col" className={`${cell} tabular`}>{t('adminPage.campus.used')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.code} className="border-b last:border-b-0">
              <td className={`${cell} font-medium`} dir="ltr">{row.code}</td>
              <td className={cell}>{row.school_name}</td>
              <td className={`${cell} tabular`}>{row.used_count.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ReferralFunnel({ referrals }: { referrals: ReferralBreakdown }) {
  const { t } = useTranslation()
  const steps = [
    ['pending', referrals.pending],
    ['qualified', referrals.qualified],
    ['rewarded', referrals.rewarded],
  ] as const
  const total = referrals.pending + referrals.qualified + referrals.rewarded
  if (total === 0) return <p className="text-sm text-muted-foreground">{t('adminPage.referrals.empty')}</p>
  const max = Math.max(...steps.map(([, n]) => n), 1)
  return (
    <ol className="space-y-3">
      {steps.map(([key, count]) => (
        <li key={key}>
          <div className="flex items-baseline justify-between text-sm">
            <span>{t(`adminPage.referrals.${key}`)}</span>
            <span className="tabular font-medium">{count.toLocaleString()}</span>
          </div>
          <div aria-hidden className="mt-1 h-2 rounded-sm bg-muted">
            <div className="h-full rounded-sm bg-secondary" style={{ width: `${(count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  )
}

export function PartnerClicks({ rows }: { rows: PartnerClickCount[] }) {
  const { t } = useTranslation()
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t('adminPage.clicks.empty')}</p>
  const max = Math.max(...rows.map((r) => r.clicks), 1)
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <caption className="sr-only">{t('adminPage.clicks.title')}</caption>
        <thead className="border-b text-muted-foreground">
          <tr>
            <th scope="col" className={cell}>{t('adminPage.clicks.partner')}</th>
            <th scope="col" className={cell}>{t('adminPage.clicks.clicks')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.offer_id} className="border-b last:border-b-0">
              <td className={cell}>{row.name}</td>
              <td className={cell}>
                <div className="flex items-center gap-3">
                  <span className="tabular w-10 font-medium">{row.clicks.toLocaleString()}</span>
                  <div aria-hidden className="h-2 min-w-16 flex-1 rounded-sm bg-muted">
                    <div className="h-full rounded-sm bg-secondary" style={{ width: `${(row.clicks / max) * 100}%` }} />
                  </div>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
