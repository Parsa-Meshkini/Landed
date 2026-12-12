import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { ChoiceGroup } from '@/components/auth/onboarding/ChoiceGroup'
import { CityCombobox } from '@/components/auth/onboarding/CityCombobox'
import { TextField } from '@/components/auth/TextField'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { ApiError } from '@/lib/api-client'
import { LOCALE_NAMES, SUPPORTED_LOCALES, type Locale } from '@/lib/i18n'
import {
  clearOnboardingStep,
  ONBOARDING_STEPS,
  readOnboardingStep,
  saveOnboardingStep,
} from '@/lib/onboarding-progress'
import { clearPendingCode, readPendingCode } from '@/lib/pending-code'
import type { ArrivalStage, NewcomerStatus, ProfileUpdate } from '@/types/models'

const STATUSES: NewcomerStatus[] = [
  'international_student',
  'permanent_resident',
  'work_permit',
  'newcomer_family',
  'pre_arrival',
]
const ARRIVALS: ArrivalStage[] = ['before_arrival', 'week_1', 'month_1_3', 'month_3_12', 'year_1_plus']
const TOTAL = ONBOARDING_STEPS

export function OnboardingPage() {
  const { t, i18n } = useTranslation()
  const { user, updateProfile } = useAuth()
  const navigate = useNavigate()
  // Resume where the user left off: a reload must not restart at step 1 with saved answers prefilled.
  const [step, setStep] = useState(() => (user ? readOnboardingStep(user) : 0))
  const [status, setStatus] = useState<NewcomerStatus | null>(user?.newcomer_status ?? null)
  const [arrival, setArrival] = useState<ArrivalStage | null>(user?.arrival_stage ?? null)
  const [city, setCity] = useState(user?.city ?? 'Toronto')
  // A code from an invite link (/signup?ref=… or ?campus=…) is prefilled here.
  const [pending] = useState(readPendingCode)
  const [codeKind, setCodeKind] = useState<'campus_code' | 'referral_code'>(pending?.kind ?? 'campus_code')
  const [code, setCode] = useState(pending?.code ?? '')
  const [error, setError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  // Bumped on every rejected code so the field is re-focused even when the message is identical.
  const [codeErrorTick, setCodeErrorTick] = useState(0)
  const [busy, setBusy] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)
  const moved = useRef(false)

  useEffect(() => {
    if (moved.current) headingRef.current?.focus()
  }, [step])

  // Focus the field only after the error has rendered, so a screen reader reads it with its
  // invalid state and message (focusing in the catch would run before that render).
  useEffect(() => {
    if (codeErrorTick > 0) codeRef.current?.focus()
  }, [codeErrorTick])

  const userId = user?.id
  useEffect(() => {
    if (userId !== undefined) saveOnboardingStep(userId, step)
  }, [userId, step])

  const locale = (i18n.resolvedLanguage ?? 'en') as Locale

  async function save(changes: ProfileUpdate, next: () => void) {
    setBusy(true)
    setError(null)
    setCodeError(null)
    try {
      await updateProfile(changes)
      next()
    } catch (err) {
      // A rejected Campus Pass or referral code is the user's to fix, so say so on the Code field.
      const key = err instanceof ApiError ? `auth.onboarding.codeErrors.${err.code}` : null
      if (key && i18n.exists(key)) {
        setCodeError(t(key))
        setCodeErrorTick((n) => n + 1)
      } else {
        setError(t('auth.onboarding.saveError'))
      }
    } finally {
      setBusy(false)
    }
  }

  function advance() {
    moved.current = true
    setStep((s) => s + 1)
  }

  function onContinue() {
    setError(null)
    if (step === 0) return void save({ locale }, advance)
    if (step === 1) {
      if (!status) return setError(t('auth.onboarding.required'))
      return void save({ newcomer_status: status }, advance)
    }
    if (step === 2) {
      if (!arrival || !city.trim()) return setError(t('auth.onboarding.required'))
      return void save({ arrival_stage: arrival, city: city.trim() }, advance)
    }
    return finish(code.trim())
  }

  function finish(value: string) {
    const changes: ProfileUpdate = { onboarding_done: true }
    if (value) changes[codeKind] = value
    void save(changes, () => {
      clearPendingCode()
      if (userId !== undefined) clearOnboardingStep(userId)
      navigate('/dashboard', { replace: true })
    })
  }

  function back() {
    moved.current = true
    setError(null)
    setStep((s) => s - 1)
  }

  const heading = (key: string) => (
    <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold outline-none">
      {t(key)}
    </h1>
  )

  return (
    <AuthLayout hideLanguage>
      <p className="mb-6 text-sm text-muted-foreground">
        {t('auth.onboarding.progress', { current: step + 1, total: TOTAL })}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onContinue()
        }}
        noValidate
        className="space-y-6"
      >
        {step === 0 && (
          <ChoiceGroup
            name="locale"
            legend={heading('auth.onboarding.language.title')}
            hint={t('auth.onboarding.language.hint')}
            columns
            value={locale}
            onChange={(value) => void i18n.changeLanguage(value)}
            choices={SUPPORTED_LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l], lang: l }))}
          />
        )}
        {step === 1 && (
          <ChoiceGroup
            name="status"
            legend={heading('auth.onboarding.status.title')}
            hint={t('auth.onboarding.status.hint')}
            value={status}
            onChange={(v) => setStatus(v as NewcomerStatus)}
            invalid={Boolean(error) && !status}
            choices={STATUSES.map((s) => ({ value: s, label: t(`auth.onboarding.status.options.${s}`) }))}
          />
        )}
        {step === 2 && (
          <>
            <ChoiceGroup
              name="arrival"
              legend={heading('auth.onboarding.arrival.title')}
              hint={t('auth.onboarding.arrival.hint')}
              value={arrival}
              onChange={(v) => setArrival(v as ArrivalStage)}
              invalid={Boolean(error) && !arrival}
              choices={ARRIVALS.map((a) => ({ value: a, label: t(`auth.onboarding.arrival.options.${a}`) }))}
              />
            <CityCombobox
              id="onboarding-city"
              label={t('auth.onboarding.arrival.city')}
              value={city}
              onChange={setCity}
            />
          </>
        )}
        {step === 3 && (
          <>
            <div>
              {heading('auth.onboarding.code.title')}
              <p className="mt-1 text-muted-foreground">{t('auth.onboarding.code.hint')}</p>
            </div>
            <ChoiceGroup
              name="code-kind"
              legend={<span className="sr-only">{t('auth.onboarding.code.kindLegend')}</span>}
              value={codeKind}
              onChange={(v) => setCodeKind(v as typeof codeKind)}
              choices={[
                { value: 'campus_code', label: t('auth.onboarding.code.campus') },
                { value: 'referral_code', label: t('auth.onboarding.code.referral') },
              ]}
            />
            <TextField
              id="onboarding-code"
              ref={codeRef}
              label={t('auth.onboarding.code.label')}
              autoCapitalize="characters"
              autoComplete="off"
              value={code}
              error={codeError ?? undefined}
              onChange={(e) => {
                setCode(e.target.value)
                setCodeError(null)
              }}
            />
          </>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {step > 0 && (
            <Button type="button" variant="outline" onClick={back} disabled={busy}>
              {t('auth.onboarding.back')}
            </Button>
          )}
          <Button type="submit" disabled={busy}>
            {step === TOTAL - 1 ? t('auth.onboarding.finish') : t('auth.onboarding.continue')}
          </Button>
          {step === TOTAL - 1 && (
            <Button type="button" variant="ghost" onClick={() => finish('')} disabled={busy}>
              {t('auth.onboarding.skip')}
            </Button>
          )}
        </div>
      </form>
    </AuthLayout>
  )
}
