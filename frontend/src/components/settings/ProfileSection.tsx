import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CityCombobox } from '@/components/auth/onboarding/CityCombobox'
import { TextField } from '@/components/auth/TextField'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { LOCALE_NAMES, SUPPORTED_LOCALES, type Locale } from '@/lib/i18n'
import type { ArrivalStage, NewcomerStatus, ProfileUpdate } from '@/types/models'
import { SelectField } from './SelectField'

const STATUSES: NewcomerStatus[] = ['international_student', 'permanent_resident', 'work_permit', 'newcomer_family', 'pre_arrival']
const ARRIVALS: ArrivalStage[] = ['before_arrival', 'week_1', 'month_1_3', 'month_3_12', 'year_1_plus']

export function ProfileSection() {
  const { t, i18n } = useTranslation()
  const { user, updateProfile } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [status, setStatus] = useState<NewcomerStatus | ''>(user?.newcomer_status ?? '')
  const [arrival, setArrival] = useState<ArrivalStage | ''>(user?.arrival_stage ?? '')
  const [city, setCity] = useState(user?.city ?? '')
  const [nameError, setNameError] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const locale = (i18n.resolvedLanguage ?? 'en') as Locale

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setNameError(t('settingsPage.profile.nameRequired'))
      return
    }
    setNameError(null)
    setState('saving')
    const changes: ProfileUpdate = { name: name.trim(), locale }
    if (status) changes.newcomer_status = status
    if (arrival) changes.arrival_stage = arrival
    if (city.trim()) changes.city = city.trim()
    try {
      await updateProfile(changes)
      setState('saved')
    } catch {
      setState('error')
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="grid max-w-xl gap-4">
      <TextField id="profile-name" label={t('settingsPage.profile.name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" error={nameError ?? undefined} />
      <SelectField id="profile-language" label={t('settingsPage.profile.language')} value={locale} onChange={(e) => void i18n.changeLanguage(e.target.value)}>
        {SUPPORTED_LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </SelectField>
      <SelectField id="profile-status" label={t('settingsPage.profile.status')} value={status} onChange={(e) => setStatus(e.target.value as NewcomerStatus | '')}>
        <option value="">{t('settingsPage.profile.choose')}</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {t(`auth.onboarding.status.options.${s}`)}
          </option>
        ))}
      </SelectField>
      <SelectField id="profile-arrival" label={t('settingsPage.profile.arrival')} value={arrival} onChange={(e) => setArrival(e.target.value as ArrivalStage | '')}>
        <option value="">{t('settingsPage.profile.choose')}</option>
        {ARRIVALS.map((a) => (
          <option key={a} value={a}>
            {t(`auth.onboarding.arrival.options.${a}`)}
          </option>
        ))}
      </SelectField>
      <CityCombobox id="profile-city" label={t('settingsPage.profile.city')} value={city} onChange={setCity} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" disabled={state === 'saving'}>
          {state === 'saving' ? t('settingsPage.profile.saving') : t('settingsPage.profile.save')}
        </Button>
        <span role="status" className="text-sm text-success">
          {state === 'saved' ? t('settingsPage.profile.saved') : ''}
        </span>
        {state === 'error' && (
          <span role="alert" className="text-sm text-destructive">
            {t('settingsPage.profile.saveError')}
          </span>
        )}
      </div>
    </form>
  )
}
