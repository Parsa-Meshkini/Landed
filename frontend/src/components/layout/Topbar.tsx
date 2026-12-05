import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { LanguageSwitcher } from './LanguageSwitcher'
import { NAV_ITEMS } from './nav-items'
import { PlanBadge } from './PlanBadge'

export function Topbar() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const activeItem = NAV_ITEMS.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  )
  const ActiveIcon = activeItem?.icon
  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  async function handleLogout() {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 flex min-h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between gap-3 border-b border-border/80 bg-card/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md md:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        <Wordmark className="md:hidden" />
        {activeItem && (
          <div className="hidden items-center gap-2.5 md:flex">
            {ActiveIcon && <ActiveIcon aria-hidden className="size-4 text-muted-foreground" />}
            <span className="truncate font-display text-sm font-semibold tracking-tight text-foreground">
              {t(activeItem.labelKey)}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <LanguageSwitcher />

        <div aria-hidden className="hidden h-5 w-px bg-border sm:block" />

        {user && (
          <div className="flex items-center gap-2">
            <PlanBadge tier={user.tier} />
            <div className="hidden items-center gap-2 rounded-full border border-border/70 bg-background/80 py-1 pe-3 ps-1.5 lg:flex">
              <span
                aria-hidden
                className="flex size-6 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground"
              >
                {initials || 'L'}
              </span>
              <span className="max-w-36 truncate text-xs font-medium text-foreground">{user.name}</span>
            </div>
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleLogout()}
          className="min-h-10 gap-1.5 text-muted-foreground hover:bg-muted/70 hover:text-foreground"
        >
          <LogOut aria-hidden className="size-4 rtl:rotate-180" />
          <span className="sr-only sm:not-sr-only">{t('shell.account.logout')}</span>
        </Button>
      </div>
    </header>
  )
}
