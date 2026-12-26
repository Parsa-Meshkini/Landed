import { ChevronRight, LogOut, Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/auth/TextField'
import { ChangeEmailForm } from '@/components/settings/ChangeEmailForm'
import { isWeakPassword, MIN_PASSWORD_LENGTH } from '@/components/auth/validation'
import { api, ApiError } from '@/lib/api-client'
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
      <ChangeEmailForm />
      <ChangePasswordForm />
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

function ChangePasswordForm() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  function inlineError(msg: string) {
    setError(msg)
    setSuccess(false)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(false)

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return inlineError(t('settingsPage.account.changePassword.short'))
    }
    if (isWeakPassword(newPassword, { email: user?.email, name: user?.name })) {
      return inlineError(t('settingsPage.account.changePassword.weak'))
    }
    if (newPassword !== confirmPassword) {
      return inlineError(t('settingsPage.account.changePassword.mismatch'))
    }

    setSubmitting(true)
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setSuccess(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_CREDENTIALS') {
        inlineError(t('settingsPage.account.changePassword.wrongCurrent'))
      } else if (err instanceof ApiError && err.code === 'WEAK_PASSWORD') {
        inlineError(t('settingsPage.account.changePassword.weak'))
      } else {
        inlineError(t('settingsPage.account.changePassword.error'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-3">
      <h3 className="text-sm font-medium">{t('settingsPage.account.changePassword.title')}</h3>

      <TextField
        id="cp-current"
        type={showCurrent ? 'text' : 'password'}
        label={t('settingsPage.account.changePassword.current')}
        autoComplete="current-password"
        endSlot={
          <button
            type="button"
            aria-label={
              showCurrent
                ? t('settingsPage.account.changePassword.hide')
                : t('settingsPage.account.changePassword.show')
            }
            onClick={() => setShowCurrent((v) => !v)}
            className="text-muted-foreground"
          >
            {showCurrent ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
          </button>
        }
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
        required
      />

      <TextField
        id="cp-new"
        type={showNew ? 'text' : 'password'}
        label={t('settingsPage.account.changePassword.new')}
        autoComplete="new-password"
        endSlot={
          <button
            type="button"
            aria-label={
              showNew
                ? t('settingsPage.account.changePassword.hide')
                : t('settingsPage.account.changePassword.show')
            }
            onClick={() => setShowNew((v) => !v)}
            className="text-muted-foreground"
          >
            {showNew ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
          </button>
        }
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        required
        hint={t('settingsPage.account.changePassword.newHint', { min: MIN_PASSWORD_LENGTH })}
      />

      <TextField
        id="cp-confirm"
        type={showConfirm ? 'text' : 'password'}
        label={t('settingsPage.account.changePassword.confirm')}
        autoComplete="new-password"
        endSlot={
          <button
            type="button"
            aria-label={
              showConfirm
                ? t('settingsPage.account.changePassword.hide')
                : t('settingsPage.account.changePassword.show')
            }
            onClick={() => setShowConfirm((v) => !v)}
            className="text-muted-foreground"
          >
            {showConfirm ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
          </button>
        }
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        required
      />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('settingsPage.account.changePassword.success')}
        </p>
      )}

      <Button type="submit" disabled={submitting}>
        {submitting
          ? t('settingsPage.account.changePassword.submitting')
          : t('settingsPage.account.changePassword.submit')}
      </Button>
    </form>
  )
}
