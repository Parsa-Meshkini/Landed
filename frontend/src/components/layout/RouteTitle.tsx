import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { matchPath, useLocation } from 'react-router'

/** Translation key of each route's page name, in the same words as its <h1>. First match wins. */
const TITLES: [pattern: string, key: string][] = [
  ['/login', 'auth.login.title'],
  ['/signup', 'auth.signup.title'],
  ['/forgot-password', 'auth.forgot.title'],
  ['/reset-password', 'auth.reset.title'],
  ['/confirm-email', 'auth.confirmEmail.title'],
  ['/onboarding', 'shell.pageTitle.onboarding'],
  ['/verify/:token', 'reportsPage.verify.kicker'],
  ['/dashboard', 'nav.dashboard'],
  ['/checklist', 'nav.checklist'],
  ['/learn/*', 'learnPage.title'],
  ['/learn', 'learnPage.title'],
  ['/credit', 'creditPage.title'],
  ['/reports', 'reportsPage.title'],
  ['/budget', 'budgetPage.title'],
  ['/partners', 'partnersPage.title'],
  ['/referrals', 'referralsPage.title'],
  ['/settings/privacy', 'privacyPage.title'],
  ['/settings', 'settingsPage.title'],
  ['/admin', 'adminPage.title'],
]

export const SITE_NAME = 'Landed'

/**
 * Gives every page its own browser tab title, "Budget | Landed" (WCAG 2.4.2 Page Titled, #63).
 * The landing and pricing pages set richer meta themselves (usePageMeta), so they are left alone.
 */
export function RouteTitle() {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()

  useEffect(() => {
    const key = TITLES.find(([pattern]) => matchPath(pattern, pathname))?.[1]
    if (key) document.title = `${t(key)} | ${SITE_NAME}`
  }, [pathname, t, i18n.language])

  return null
}
