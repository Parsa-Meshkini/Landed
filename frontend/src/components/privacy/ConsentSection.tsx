import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useConsents, useUpdateConsent } from '@/hooks/usePrivacy'
import type { ConsentOut } from '@/types/models'

type ConsentKey = 'analytics_opt_in' | 'partner_offers_opt_in' | 'email_reminders'

/** `soon`: the feature does not exist yet, so the switch is shown but can't be turned on (#64). */
const ITEMS: Array<{ key: ConsentKey; i18n: 'analytics' | 'partnerOffers' | 'emailReminders'; soon?: boolean }> = [
  { key: 'analytics_opt_in', i18n: 'analytics' },
  { key: 'partner_offers_opt_in', i18n: 'partnerOffers' },
  { key: 'email_reminders', i18n: 'emailReminders', soon: true },
]

function Switch({
  id,
  checked,
  onToggle,
  labelledBy,
  describedBy,
  disabled = false,
}: {
  id: string
  checked: boolean
  onToggle: () => void
  labelledBy: string
  describedBy: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClick={onToggle}
      disabled={disabled}
      className="relative inline-flex h-11 w-14 shrink-0 items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden
        className={`flex h-7 w-12 items-center rounded-full border px-0.5 transition-colors ${
          checked ? 'border-secondary bg-secondary' : 'border-input bg-muted'
        }`}
      >
        <span
          className={`size-5 rounded-full transition-transform ${
            checked ? 'bg-cream translate-x-5 rtl:-translate-x-5' : 'bg-slate'
          }`}
        />
      </span>
    </button>
  )
}

export function ConsentSection() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useConsents()
  const update = useUpdateConsent()
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle')

  const toggle = (consents: ConsentOut, key: ConsentKey) => {
    setStatus('idle')
    update.mutate({ [key]: !consents[key] }, { onSuccess: () => setStatus('saved'), onError: () => setStatus('failed') })
  }

  return (
    <section aria-labelledby="privacy-consents" className="border-t py-7 first:border-t-0">
      <h2 id="privacy-consents" className="text-xl font-semibold">
        {t('privacyPage.consents.title')}
      </h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">{t('privacyPage.consents.intro')}</p>
      {isPending ? (
        <div role="status" aria-busy="true" className="space-y-4 motion-safe:animate-pulse">
          <span className="sr-only">{t('privacyPage.loading')}</span>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-md bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-sm">{t('privacyPage.error')}</p>
          <Button variant="outline" onClick={() => void refetch()}>
            {t('privacyPage.retry')}
          </Button>
        </div>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {ITEMS.map(({ key, i18n, soon }) => (
            <li key={key} className="flex items-start justify-between gap-4 p-4">
              <div>
                <p id={`consent-${key}-label`} className="font-medium">
                  {t(`privacyPage.consents.${i18n}.label`)}
                </p>
                <p id={`consent-${key}-desc`} className="mt-1 text-sm text-muted-foreground">
                  {t(`privacyPage.consents.${i18n}.desc`)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {soon ? (
                  <span id={`consent-${key}-soon`} className="rounded-sm bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {t('privacyPage.consents.comingSoon')}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground" aria-hidden>
                    {data[key] ? t('privacyPage.consents.on') : t('privacyPage.consents.off')}
                  </span>
                )}
                <Switch
                  id={`consent-${key}`}
                  checked={data[key]}
                  onToggle={() => toggle(data, key)}
                  labelledBy={`consent-${key}-label`}
                  describedBy={soon ? `consent-${key}-desc consent-${key}-soon` : `consent-${key}-desc`}
                  disabled={soon}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p role="status" aria-live="polite" className={`mt-3 min-h-5 text-sm ${status === 'failed' ? 'text-destructive' : 'text-success'}`}>
        {status === 'saved' ? t('privacyPage.consents.saved') : status === 'failed' ? t('privacyPage.consents.saveFailed') : ''}
      </p>
    </section>
  )
}
