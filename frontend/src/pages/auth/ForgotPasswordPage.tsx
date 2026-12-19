import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { ErrorSummary } from '@/components/auth/ErrorSummary'
import { rateLimitMessage } from '@/components/auth/rate-limit-message'
import { TextField } from '@/components/auth/TextField'
import { isEmail } from '@/components/auth/validation'
import { Button } from '@/components/ui/button'
import { ApiError, api } from '@/lib/api-client'

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    const problem = !email.trim()
      ? t('auth.validation.emailRequired')
      : !isEmail(email)
        ? t('auth.validation.emailInvalid')
        : undefined
    setEmailError(problem)
    if (problem) {
      formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    setBusy(true)
    try {
      await api.post('/auth/password/forgot', { email: email.trim() }, { auth: false })
      setSent(true)
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === 'RATE_LIMITED'
          ? rateLimitMessage(t, error)
          : t('auth.forgot.generic'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-3xl font-semibold">{t('auth.forgot.title')}</h1>
      {sent ? (
        <p role="status" className="mt-6 rounded-md border bg-card px-4 py-3 text-sm" data-testid="forgot-sent">
          {t('auth.forgot.sent')}
        </p>
      ) : (
        <>
          <p className="mt-2 text-muted-foreground">{t('auth.forgot.subtitle')}</p>
          <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
            <ErrorSummary messages={[...(emailError ? [emailError] : []), ...(formError ? [formError] : [])]} />
            <TextField
              id="forgot-email"
              label={t('auth.login.email')}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
            />
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? t('auth.forgot.submitting') : t('auth.forgot.submit')}
            </Button>
          </form>
        </>
      )}
      <p className="mt-6 text-sm">
        <Link to="/login" className="font-medium text-accent underline underline-offset-4">
          {t('auth.forgot.back')}
        </Link>
      </p>
    </AuthLayout>
  )
}
