import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { PasswordField } from '@/components/auth/PasswordField'
import { rateLimitMessage } from '@/components/auth/rate-limit-message'
import { TextField } from '@/components/auth/TextField'
import { isEmail } from '@/components/auth/validation'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { ApiError, api } from '@/lib/api-client'

export function ChangeEmailForm() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSent(false)
    const next = email.trim()
    if (!isEmail(next)) return setError(t('auth.validation.emailInvalid'))
    if (next.toLowerCase() === user?.email.toLowerCase()) return setError(t('settingsPage.account.changeEmail.same'))
    setBusy(true)
    try {
      await api.post('/auth/change-email', { current_password: password, new_email: next })
      setSent(true)
      setEmail('')
      setPassword('')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_CREDENTIALS') {
        setError(t('settingsPage.account.changeEmail.wrongPassword'))
      } else if (err instanceof ApiError && err.code === 'RATE_LIMITED') setError(rateLimitMessage(t, err))
      else setError(t('settingsPage.account.changeEmail.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-3">
      <h3 className="text-base font-semibold">{t('settingsPage.account.changeEmail.title')}</h3>
      <p className="break-words text-sm text-muted-foreground">
        {t('settingsPage.account.changeEmail.hint', { email: user?.email })}
      </p>
      <TextField
        id="ce-email"
        type="email"
        label={t('settingsPage.account.changeEmail.new')}
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <PasswordField
        id="ce-password"
        label={t('settingsPage.account.changeEmail.password')}
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {sent && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('settingsPage.account.changeEmail.sent')}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? t('settingsPage.account.changeEmail.submitting') : t('settingsPage.account.changeEmail.submit')}
      </Button>
    </form>
  )
}
