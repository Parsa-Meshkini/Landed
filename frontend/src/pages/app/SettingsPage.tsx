import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { PlanSection } from '@/components/billing/PlanSection'
import { AccountSection } from '@/components/settings/AccountSection'
import { ProfileSection } from '@/components/settings/ProfileSection'
import { Section } from '@/components/settings/Section'

const ANCHORS = ['plan', 'profile', 'account'] as const

export function SettingsPage() {
  const { t } = useTranslation()
  const { hash } = useLocation()

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.()
  }, [hash])

  return (
    <div>
      <h1 className="text-3xl font-semibold md:text-4xl">{t('settingsPage.title')}</h1>
      <p className="mb-5 mt-2 text-muted-foreground">{t('settingsPage.subtitle')}</p>
      <nav aria-label={t('settingsPage.nav.label')} className="mb-8 flex flex-wrap gap-x-5">
        {ANCHORS.map((a) => (
          <a key={a} href={`#${a}`} className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline-offset-4 hover:underline">
            {t(`settingsPage.nav.${a}`)}
          </a>
        ))}
      </nav>
      <Section id="plan" title={t('settingsPage.plan.title')} description={t('settingsPage.plan.subtitle')}>
        <PlanSection />
      </Section>
      <Section id="profile" title={t('settingsPage.profile.title')} description={t('settingsPage.profile.subtitle')}>
        <ProfileSection />
      </Section>
      <Section id="account" title={t('settingsPage.account.title')}>
        <AccountSection />
      </Section>
    </div>
  )
}
