import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Wordmark } from '@/components/brand/Wordmark'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { visibleNavItems } from './nav-items'

export function Sidebar() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const items = visibleNavItems(user?.role === 'ADMIN')
  return (
    <aside className="fixed inset-y-0 start-0 z-30 hidden w-60 flex-col bg-secondary text-secondary-foreground md:flex">
      <div className="px-6 pb-6 pt-7">
        <Wordmark to="/dashboard" />
      </div>
      <nav aria-label={t('shell.nav.primary')} className="flex-1 overflow-y-auto px-3">
        <ul className="flex flex-col gap-1">
          {items.map(({ to, labelKey, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-3 rounded-md border-s-2 px-3 text-sm transition-colors',
                    isActive
                      ? 'border-coral bg-navy-2 font-medium text-cream'
                      : 'border-transparent text-mist hover:bg-navy-2/60 hover:text-cream',
                  )
                }
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                {t(labelKey)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <p className="px-6 pb-6 text-xs text-mist">{t('app.tagline')}</p>
    </aside>
  )
}
