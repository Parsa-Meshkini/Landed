import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { AuthRedirect } from '@/components/auth/AuthRedirect'
import { ErrorSummary } from '@/components/auth/ErrorSummary'
import { PasswordField } from '@/components/auth/PasswordField'
import { TextField } from '@/components/auth/TextField'
import { rateLimitMessage } from '@/components/auth/rate-limit-message'
import { isEmail, isWeakPassword, MIN_PASSWORD_LENGTH } from '@/components/auth/validation'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { ApiError } from '@/lib/api-client'
import type { Locale } from '@/lib/i18n'
import { savePendingCode } from '@/lib/pending-code'

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm', string>>

export function SignupPage() {
  const { t, i18n } = useTranslation()
  const { register } = useAuth()
  const [params] = useSearchParams()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [emailTaken, setEmailTaken] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  // Invite links still work: the code is applied on the onboarding code step.
  useEffect(() => savePendingCode(params), [params])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setEmailTaken(false)
    const next: Errors = {}
    if (!name.trim()) next.name = t('auth.validation.nameRequired')
    if (!email.trim()) next.email = t('auth.validation.emailRequired')
    else if (!isEmail(email)) next.email = t('auth.validation.emailInvalid')
    if (!password) next.password = t('auth.validation.passwordRequired')
    else if (password.length < MIN_PASSWORD_LENGTH) next.password = t('auth.validation.passwordShort')
    else if (isWeakPassword(password, { email, name })) next.password = t('auth.validation.passwordWeak')
    if (!confirm) next.confirm = t('auth.validation.confirmRequired')
    else if (password && confirm !== password) next.confirm = t('auth.validation.passwordMismatch')
    setErrors(next)
    if (Object.keys(next).length > 0) {
      formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    setBusy(true)
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        locale: (i18n.resolvedLanguage ?? 'en') as Locale,
      })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') setEmailTaken(true)
      else if (error instanceof ApiError && error.code === 'WEAK_PASSWORD') {
        setErrors({ password: t('auth.validation.passwordWeak') })
        formRef.current?.querySelector<HTMLInputElement>('#signup-password')?.focus()
      }
      else if (error instanceof ApiError && error.code === 'RATE_LIMITED') {
        setFormError(rateLimitMessage(t, error))
      } else setFormError(t('auth.signup.generic'))
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <AuthRedirect />
      <h1 className="text-3xl font-semibold">{t('auth.signup.title')}</h1>
      <p className="mt-2 text-muted-foreground">{t('auth.signup.subtitle')}</p>
      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <ErrorSummary messages={[...Object.values(errors), ...(formError ? [formError] : [])]} />
        {emailTaken && (
          <div role="alert" className="rounded-md border border-destructive bg-card p-4 text-sm text-destructive">
            <Trans
              i18nKey="auth.signup.emailTaken"
              components={{ loginLink: <Link to="/login" className="font-medium underline underline-offset-4" /> }}
            />
          </div>
        )}
        <TextField
          id="signup-name"
          label={t('auth.signup.name')}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <TextField
          id="signup-email"
          label={t('auth.signup.email')}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <PasswordField
          id="signup-password"
          label={t('auth.signup.password')}
          hint={t('auth.signup.passwordHint', { count: MIN_PASSWORD_LENGTH })}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <PasswordField
          id="signup-password-confirm"
          label={t('auth.signup.confirmPassword')}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? t('auth.signup.submitting') : t('auth.signup.submit')}
        </Button>
        <p className="text-sm text-muted-foreground">{t('auth.signup.privacy')}</p>
      </form>
      <p className="mt-6 text-sm">
        {t('auth.signup.haveAccount')}{' '}
        <Link to="/login" className="font-medium text-accent underline underline-offset-4">
          {t('auth.signup.logIn')}
        </Link>
      </p>
    </AuthLayout>
  )
}
