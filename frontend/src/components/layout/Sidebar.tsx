import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { visibleNavItems } from './nav-items'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const items = visibleNavItems(user?.role === 'ADMIN')

  return (
    <aside
      className={cn(
        'fixed inset-y-0 start-0 z-30 hidden flex-col bg-secondary text-secondary-foreground transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[4.5rem]' : 'w-60',
      )}
    >
      <div
        className={cn(
          'flex items-center pb-5 pt-6',
          collapsed ? 'justify-center px-2' : 'justify-between ps-6 pe-3',
        )}
      >
        {!collapsed && <Wordmark to="/dashboard" />}
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? t('shell.sidebar.expand') : t('shell.sidebar.collapse')}
          title={collapsed ? t('shell.sidebar.expand') : t('shell.sidebar.collapse')}
          className="inline-flex size-9 items-center justify-center rounded-md text-mist transition-colors hover:bg-navy-2/70 hover:text-cream"
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden className="size-4 rtl:rotate-180" />
          ) : (
            <PanelLeftClose aria-hidden className="size-4 rtl:rotate-180" />
          )}
        </button>
      </div>

      <nav aria-label={t('shell.nav.primary')} className="flex-1 overflow-y-auto px-2.5">
        <ul className="flex flex-col gap-1">
          {items.map(({ to, labelKey, icon: Icon }) => {
            const label = t(labelKey)
            return (
              <li key={to}>
                <NavLink
                  to={to}
                  title={collapsed ? label : undefined}
                  aria-label={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center rounded-md border-s-2 text-sm transition-colors',
                      collapsed ? 'justify-center px-0' : 'gap-3 px-3',
                      isActive
                        ? 'border-coral bg-navy-2 font-medium text-cream'
                        : 'border-transparent text-mist hover:bg-navy-2/60 hover:text-cream',
                    )
                  }
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      {!collapsed && <p className="px-6 pb-6 text-xs text-mist">{t('app.tagline')}</p>}
    </aside>
  )
}
