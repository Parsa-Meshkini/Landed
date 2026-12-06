import { MoreHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { MOBILE_PRIMARY_COUNT, visibleNavItems } from './nav-items'

const TAB_CLASS =
  'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-xs leading-tight [@media(max-height:500px)]:min-h-11 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:gap-1.5'

export function MobileNav() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { pathname } = useLocation()
  // The sheet is open only on the route it was opened from, so navigating closes it.
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const open = openedAt === pathname
  const setOpen = (value: boolean) => setOpenedAt(value ? pathname : null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)

  const items = visibleNavItems(user?.role === 'ADMIN')
  const primary = items.slice(0, MOBILE_PRIMARY_COUNT)
  const more = items.slice(MOBILE_PRIMARY_COUNT)
  const moreActive = more.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`))

  // Escape closes and returns focus to the trigger; focus moves into the sheet when it opens.
  useEffect(() => {
    if (!open) return
    sheetRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenedAt(null)
        moreRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            className="absolute inset-0 bg-secondary/60"
            onClick={() => setOpen(false)}
          />
          <div
            ref={sheetRef}
            id="mobile-more-sheet"
            role="dialog"
            aria-label={t('shell.nav.moreLabel')}
            className="absolute inset-x-0 bottom-0 border-t bg-card pb-[calc(env(safe-area-inset-bottom)+4rem)]"
          >
            <div className="flex items-center justify-between px-4 pt-3">
              <p className="text-sm font-medium">{t('shell.nav.moreLabel')}</p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  moreRef.current?.focus()
                }}
                className="inline-flex size-11 items-center justify-center rounded-md"
                aria-label={t('shell.nav.close')}
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <ul className="px-2 pb-2">
              {more.map(({ to, labelKey, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-12 items-center gap-3 rounded-md border-s-2 px-3 text-sm',
                        isActive ? 'border-primary font-semibold' : 'border-transparent',
                      )
                    }
                  >
                    <Icon aria-hidden className="size-5" />
                    {t(labelKey)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <nav
        aria-label={t('shell.nav.primary')}
        className="fixed inset-x-0 bottom-0 z-50 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {primary.map(({ to, labelKey, tabLabelKey, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  cn(TAB_CLASS, isActive ? 'font-semibold text-foreground' : 'text-muted-foreground')
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon aria-hidden className={cn('size-5', isActive && 'text-foreground')} />
                    <span className={cn('border-b-2 pb-px', isActive ? 'border-primary' : 'border-transparent')}>
                      {t(tabLabelKey ?? labelKey)}
                    </span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li>
            <button
              ref={moreRef}
              type="button"
              aria-expanded={open}
              aria-controls="mobile-more-sheet"
              onClick={() => setOpen(!open)}
              className={cn(TAB_CLASS, moreActive || open ? 'font-semibold text-foreground' : 'text-muted-foreground')}
            >
              <MoreHorizontal aria-hidden className="size-5" />
              <span className={cn('border-b-2 pb-px', moreActive ? 'border-primary' : 'border-transparent')}>
                {t('shell.nav.more')}
              </span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  )
}
