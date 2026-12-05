import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { NAV_ITEMS } from './nav-items'

/** Four primary tabs plus Settings (Budget stays reachable from the dashboard and desktop sidebar). */
const TABS = NAV_ITEMS.filter((i) => i.key !== 'budget')

export function MobileNav() {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('shell.nav.primary')}
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map(({ to, key, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight',
                  isActive ? 'font-semibold text-foreground' : 'text-muted-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon aria-hidden className={cn('size-5', isActive && 'text-foreground')} />
                  <span className={cn('border-b-2 pb-px', isActive ? 'border-primary' : 'border-transparent')}>
                    {t(`nav.${key}`)}
                  </span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
