import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { ErrorSummary } from '@/components/auth/ErrorSummary'
import { rateLimitMessage } from '@/components/auth/rate-limit-message'
import { Button } from '@/components/ui/button'
import { ApiError, api } from '@/lib/api-client'

/** The API rejects anything shorter, e.g. a link a mail client cut off. */
const MIN_TOKEN_LENGTH = 20

/** Confirms on a click, not on load, so a mail scanner that opens the link can't use it up. */
export function ConfirmEmailPage() {
  const { t } = useTranslation()
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '')
  const [, setParams] = useSearchParams()
  // Held in state, so drop it from the address bar and history right away.
  useEffect(() => setParams({}, { replace: true }), [setParams])
  const [state, setState] = useState<'ready' | 'busy' | 'done' | 'invalid'>(token.length < MIN_TOKEN_LENGTH ? 'invalid' : 'ready')
  const [error, setError] = useState<string | null>(null)

  async function onConfirm() {
    setError(null)
    setState('busy')
    try {
      await api.post('/auth/email/confirm', { token }, { auth: false })
      setState('done')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_EMAIL_TOKEN') return setState('invalid')
      setError(
        err instanceof ApiError && err.code === 'RATE_LIMITED'
          ? rateLimitMessage(t, err)
          : t('auth.confirmEmail.generic'),
      )
      setState('ready')
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-3xl font-semibold">{t('auth.confirmEmail.title')}</h1>
      {state === 'done' || state === 'invalid' ? (
        <>
          {state === 'done' ? (
            <p role="status" className="mt-6 rounded-md border bg-card px-4 py-3 text-sm">
              {t('auth.confirmEmail.done')}
            </p>
          ) : (
            <p role="alert" className="mt-6 rounded-md border border-destructive px-4 py-3 text-sm">
              {t('auth.confirmEmail.invalidLink')}
            </p>
          )}
          <Button asChild size="lg" className="mt-6 w-full">
            {/* Full load: a signed-in session still holds the old email in memory. */}
            <Link to="/settings#account" reloadDocument>
              {t('auth.confirmEmail.settings')}
            </Link>
          </Button>
        </>
      ) : (
        <>
          <p className="mb-8 mt-2 text-muted-foreground">{t('auth.confirmEmail.subtitle')}</p>
          <ErrorSummary messages={error ? [error] : []} />
          <Button size="lg" className="mt-5 w-full" disabled={state === 'busy'} onClick={() => void onConfirm()}>
            {state === 'busy' ? t('auth.confirmEmail.submitting') : t('auth.confirmEmail.submit')}
          </Button>
        </>
      )}
    </AuthLayout>
  )
}
