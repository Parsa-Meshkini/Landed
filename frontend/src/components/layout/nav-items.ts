import {
  CreditCard,
  FileText,
  Gift,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  ListChecks,
  Settings,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  key: string
  /** i18n key for the visible label. */
  labelKey: string
  /** Shorter i18n key for the mobile bottom bar, where each tab is about 64px wide. */
  tabLabelKey?: string
  icon: LucideIcon
  /** Shown only to users whose role is ADMIN. */
  adminOnly?: boolean
}

/** Desktop sidebar order. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', key: 'dashboard', labelKey: 'nav.dashboard', tabLabelKey: 'shell.nav.tab.dashboard', icon: LayoutDashboard },
  { to: '/checklist', key: 'checklist', labelKey: 'nav.checklist', tabLabelKey: 'shell.nav.tab.checklist', icon: ListChecks },
  { to: '/learn', key: 'learn', labelKey: 'nav.learn', icon: GraduationCap },
  { to: '/credit', key: 'credit', labelKey: 'nav.credit', icon: CreditCard },
  { to: '/reports', key: 'reports', labelKey: 'shell.nav.reports', icon: FileText },
  { to: '/budget', key: 'budget', labelKey: 'nav.budget', icon: Wallet },
  { to: '/partners', key: 'partners', labelKey: 'shell.nav.partners', icon: Handshake },
  { to: '/referrals', key: 'referrals', labelKey: 'shell.nav.referrals', icon: Gift },
  { to: '/settings', key: 'settings', labelKey: 'nav.settings', icon: Settings },
  { to: '/admin', key: 'admin', labelKey: 'shell.nav.admin', icon: ShieldCheck, adminOnly: true },
]

/** The first four destinations get a slot in the mobile bottom bar; the rest live under "More". */
export const MOBILE_PRIMARY_COUNT = 4

export function visibleNavItems(isAdmin: boolean): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin)
}
