import { ChevronRight, LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'

export function AccountSection() {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const navigate = useNavigate()

  async function onLogout() {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <div className="max-w-xl space-y-4">
      <Link
        to="/settings/privacy"
        className="flex min-h-11 items-center justify-between gap-3 rounded-lg border bg-card p-4 hover:bg-muted"
      >
        <span>
          <span className="block font-medium">{t('settingsPage.account.privacy')}</span>
          <span className="block text-sm text-muted-foreground">{t('settingsPage.account.privacyDesc')}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 rtl:rotate-180" />
      </Link>
      <Button variant="outline" onClick={() => void onLogout()}>
        <LogOut aria-hidden className="rtl:rotate-180" />
        {t('settingsPage.account.logout')}
      </Button>
    </div>
  )
}
