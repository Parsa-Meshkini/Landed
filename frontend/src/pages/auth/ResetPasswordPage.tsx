import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { ErrorSummary } from '@/components/auth/ErrorSummary'
import { PasswordField } from '@/components/auth/PasswordField'
import { rateLimitMessage } from '@/components/auth/rate-limit-message'
import { MIN_PASSWORD_LENGTH, isWeakPassword } from '@/components/auth/validation'
import { Button } from '@/components/ui/button'
import { ApiError, api } from '@/lib/api-client'

/** The API rejects anything shorter, e.g. a link a mail client cut off. */
const MIN_TOKEN_LENGTH = 20

type Errors = Partial<Record<'password' | 'confirm', string>>

export function ResetPasswordPage() {
  const { t } = useTranslation()
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '')
  const [, setParams] = useSearchParams()
  // Held in state, so drop it from the address bar and history right away.
  useEffect(() => setParams({}, { replace: true }), [setParams])
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [invalidLink, setInvalidLink] = useState(token.length < MIN_TOKEN_LENGTH)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    const next: Errors = {}
    if (password.length < MIN_PASSWORD_LENGTH) next.password = t('auth.validation.passwordShort')
    else if (isWeakPassword(password)) next.password = t('auth.validation.passwordWeak')
    if (!confirm) next.confirm = t('auth.validation.confirmRequired')
    else if (confirm !== password) next.confirm = t('auth.validation.passwordMismatch')
    setErrors(next)
    if (Object.keys(next).length > 0) {
      formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    setBusy(true)
    try {
      await api.post('/auth/password/reset', { token, new_password: password }, { auth: false })
      setDone(true)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_RESET_TOKEN') setInvalidLink(true)
      else if (error instanceof ApiError && error.code === 'WEAK_PASSWORD')
        setErrors({ password: t('auth.validation.passwordWeak') })
      else if (error instanceof ApiError && error.code === 'RATE_LIMITED') setFormError(rateLimitMessage(t, error))
      else setFormError(t('auth.reset.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-3xl font-semibold">{t('auth.reset.title')}</h1>
      {done ? (
        <>
          <p role="status" className="mt-6 rounded-md border bg-card px-4 py-3 text-sm" data-testid="reset-done">
            {t('auth.reset.done')}
          </p>
          <Button asChild size="lg" className="mt-6 w-full">
            <Link to="/login">{t('auth.login.submit')}</Link>
          </Button>
        </>
      ) : invalidLink ? (
        <>
          <p role="alert" className="mt-6 rounded-md border border-destructive px-4 py-3 text-sm">
            {t('auth.reset.invalidLink')}
          </p>
          <Button asChild size="lg" className="mt-6 w-full">
            <Link to="/forgot-password">{t('auth.reset.requestNew')}</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="mt-2 text-muted-foreground">{t('auth.reset.subtitle')}</p>
          <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
            <ErrorSummary messages={[...Object.values(errors), ...(formError ? [formError] : [])]} />
            <PasswordField
              id="reset-password"
              label={t('auth.reset.newPassword')}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
            />
            <PasswordField
              id="reset-confirm"
              label={t('auth.reset.confirm')}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={errors.confirm}
            />
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? t('auth.reset.submitting') : t('auth.reset.submit')}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  )
}
