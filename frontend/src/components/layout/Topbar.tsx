import { ChevronDown, LogOut, Settings, Shield } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { useAuth } from '@/hooks/useAuth'
import { LanguageSwitcher } from './LanguageSwitcher'
import { NAV_ITEMS } from './nav-items'
import { PlanBadge } from './PlanBadge'

export function Topbar() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const activeItem = NAV_ITEMS.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  )

  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  useEffect(() => {
    if (!menuOpen) return
    function onPointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  async function handleLogout() {
    setMenuOpen(false)
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 [@media(max-height:500px)]:static flex min-h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between gap-2 border-b border-border/50 bg-card/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:gap-3 md:px-8">
      {/* Left zone: sole ownership for page title (desktop) or brand (mobile) */}
      <div className="flex shrink-0 items-center">
        <Wordmark className="lg:hidden" />
        {activeItem && (
          <span className="hidden truncate font-display text-sm font-semibold tracking-tight text-foreground lg:inline">
            {t(activeItem.labelKey)}
          </span>
        )}
      </div>

      {/* Right zone: Account cluster (plan badge + user menu) + far-right quiet language preference */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        {user && (
          <div className="flex items-center gap-1.5">
            <Link
              to="/settings"
              title={t('settings.plan.title', { defaultValue: 'Manage plan or redeem Campus Pass' })}
              className="relative rounded-md transition-opacity after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-[''] hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PlanBadge tier={user.tier} />
            </Link>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={user.name}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="relative flex items-center gap-2 rounded-full border border-border/60 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] bg-background/80 py-1 pe-2.5 ps-1 transition-colors hover:bg-muted/60"
              >
                <span
                  aria-hidden
                  className="flex size-6 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground"
                >
                  {initials || 'L'}
                </span>
                <span className="hidden max-w-32 truncate text-xs font-medium text-foreground lg:inline">
                  {user.name}
                </span>
                <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-1.5 w-52 rounded-lg border border-border/80 bg-card p-1.5 shadow-md"
                >
                  <div className="border-b border-border/60 px-2.5 py-2">
                    <p className="truncate text-xs font-semibold text-foreground">{user.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                  </div>

                  <div className="py-1">
                    <Link
                      to="/settings"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs pointer-coarse:min-h-11 pointer-coarse:text-sm text-foreground transition-colors hover:bg-muted/70"
                    >
                      <Settings aria-hidden className="size-3.5 text-muted-foreground" />
                      {t('nav.settings')}
                    </Link>
                    <Link
                      to="/settings/privacy"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs pointer-coarse:min-h-11 pointer-coarse:text-sm text-foreground transition-colors hover:bg-muted/70"
                    >
                      <Shield aria-hidden className="size-3.5 text-muted-foreground" />
                      {t('shell.nav.privacy')}
                    </Link>
                  </div>

                  <div className="border-t border-border/60 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs pointer-coarse:min-h-11 pointer-coarse:text-sm text-destructive transition-colors hover:bg-muted/70"
                    >
                      <LogOut aria-hidden className="size-3.5 rtl:rotate-180" />
                      {t('shell.account.logout')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div aria-hidden className="hidden h-4 w-px bg-border/60 sm:block" />

        <LanguageSwitcher compact />
      </div>
    </header>
  )
}
