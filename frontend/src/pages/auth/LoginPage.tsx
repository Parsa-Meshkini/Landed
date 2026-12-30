import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AuthRedirect } from '@/components/auth/AuthRedirect'
import { ErrorSummary } from '@/components/auth/ErrorSummary'
import { PasswordField } from '@/components/auth/PasswordField'
import { rateLimitMessage } from '@/components/auth/rate-limit-message'
import { TextField } from '@/components/auth/TextField'
import { isEmail } from '@/components/auth/validation'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { ApiError } from '@/lib/api-client'

type Errors = Partial<Record<'email' | 'password', string>>

/** What happened to a paid subscription when the account was deleted (#109). */
const DELETED_NOTICE = {
  none: 'privacyPage.delete.notice',
  confirmed: 'privacyPage.delete.noticeCancelled',
  pending: 'privacyPage.delete.noticePending',
} as const

export function LoginPage() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [accountDeleted] = useState(
    () => (location.state as { accountDeleted?: keyof typeof DELETED_NOTICE } | null)?.accountDeleted,
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  // Drop the one-shot nav state so a refresh does not keep the banner (#90).
  useEffect(() => {
    if (!accountDeleted) return
    navigate(location.pathname, { replace: true, state: null })
  }, [accountDeleted, location.pathname, navigate])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    const next: Errors = {}
    if (!email.trim()) next.email = t('auth.validation.emailRequired')
    else if (!isEmail(email)) next.email = t('auth.validation.emailInvalid')
    if (!password) next.password = t('auth.validation.passwordRequired')
    setErrors(next)
    if (Object.keys(next).length > 0) {
      formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    setBusy(true)
    try {
      await login({ email: email.trim(), password })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'RATE_LIMITED') {
        setFormError(rateLimitMessage(t, error))
      } else if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
        setFormError(t('auth.login.invalidCredentials'))
      } else {
        setFormError(t('auth.login.generic'))
      }
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <AuthRedirect allowFrom />
      <h1 className="text-3xl font-semibold">{t('auth.login.title')}</h1>
      <p className="mt-2 text-muted-foreground">{t('auth.login.subtitle')}</p>
      {accountDeleted ? (
        <p
          role="status"
          className="mt-6 rounded-md border bg-card px-4 py-3 text-sm"
          data-testid="account-deleted-banner"
        >
          {t(DELETED_NOTICE[accountDeleted])}
        </p>
      ) : null}
      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <ErrorSummary messages={[...Object.values(errors), ...(formError ? [formError] : [])]} />
        <TextField
          id="login-email"
          label={t('auth.login.email')}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <PasswordField
          id="login-password"
          label={t('auth.login.password')}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? t('auth.login.submitting') : t('auth.login.submit')}
        </Button>
      </form>
      <p className="mt-4 text-sm">
        <Link to="/forgot-password" className="font-medium text-accent underline underline-offset-4">
          {t('auth.login.forgot')}
        </Link>
      </p>
      <p className="mt-6 text-sm">
        {t('auth.login.noAccount')}{' '}
        <Link to="/signup" className="font-medium text-accent underline underline-offset-4">
          {t('auth.login.signUp')}
        </Link>
      </p>
    </AuthLayout>
  )
}
