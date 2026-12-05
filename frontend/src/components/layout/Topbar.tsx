import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { LanguageSwitcher } from './LanguageSwitcher'
import { PlanBadge } from './PlanBadge'

export function Topbar() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 flex min-h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-3 border-b bg-background px-4 pt-[env(safe-area-inset-top)] md:px-8">
      <Wordmark className="md:hidden" />
      <div className="ms-auto flex items-center gap-2 sm:gap-3">
        <LanguageSwitcher />
        {user && <PlanBadge tier={user.tier} />}
        {user && <span className="hidden max-w-40 truncate text-sm lg:inline">{user.name}</span>}
        <Button variant="ghost" size="sm" onClick={() => void handleLogout()} className="min-h-11">
          <LogOut aria-hidden className="rtl:rotate-180" />
          <span className="sr-only sm:not-sr-only">{t('shell.account.logout')}</span>
        </Button>
      </div>
    </header>
  )
}
