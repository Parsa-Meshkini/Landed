import { CreditCard, GraduationCap, LayoutDashboard, ListChecks, Settings, Wallet } from 'lucide-react'

export const NAV_ITEMS = [
  { to: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
  { to: '/checklist', key: 'checklist', icon: ListChecks },
  { to: '/learn', key: 'learn', icon: GraduationCap },
  { to: '/credit', key: 'credit', icon: CreditCard },
  { to: '/budget', key: 'budget', icon: Wallet },
  { to: '/settings', key: 'settings', icon: Settings },
] as const
