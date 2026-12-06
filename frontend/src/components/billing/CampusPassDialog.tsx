import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/useAuth'
import { billingErrorKey, useRedeemCampusPass } from '@/hooks/useBilling'
import type { CampusPassRedeemResponse } from '@/types/models'
import { useFormatters } from './format'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

export function CampusPassDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { updateProfile } = useAuth()
  const { date } = useFormatters()
  const redeem = useRedeemCampusPass()
  const [code, setCode] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [result, setResult] = useState<CampusPassRedeemResponse | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const doneRef = useRef<HTMLButtonElement>(null)
  const uid = useId()
  const titleId = `${uid}-title`
  const descId = `${uid}-desc`
  const errorId = `${uid}-error`

  // Focus the field on open; give focus back to whatever opened the dialog on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    inputRef.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      if (opener && document.contains(opener)) opener.focus()
    }
  }, [])

  useEffect(() => {
    if (result) doneRef.current?.focus()
  }, [result])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const nodes = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
    if (nodes.length === 0) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const value = code.trim()
    redeem.reset()
    if (value.length < 3 || value.length > 32) {
      setFieldError(t('settingsPage.campus.invalidLength'))
      inputRef.current?.focus()
      return
    }
    setFieldError(null)
    try {
      setResult(await redeem.mutateAsync(value))
      await updateProfile({}).catch(() => undefined) // refresh the signed-in user's plan
    } catch {
      inputRef.current?.focus()
    }
  }

  const error = fieldError ?? (redeem.isError ? t(billingErrorKey(redeem.error)) : null)

  return createPortal(
    <div
      className="fixed inset-0 z-[60] grid place-items-end bg-foreground/50 sm:place-items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onKeyDown={onKeyDown}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-lg border bg-card p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-6"
      >
        {result ? (
          <div className="space-y-5">
            <h2 id={titleId} className="font-display text-xl font-semibold">
              {t('settingsPage.campus.successTitle')}
            </h2>
            <p id={descId} role="status">
              {t('settingsPage.campus.successBody', { school: result.school_name, date: date(result.trial_ends_at) })}
            </p>
            <Button ref={doneRef} onClick={onClose} variant="secondary">
              {t('settingsPage.campus.done')}
            </Button>
          </div>
        ) : (
          <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4">
            <h2 id={titleId} className="font-display text-xl font-semibold">
              {t('settingsPage.campus.title')}
            </h2>
            <p id={descId} className="text-sm text-muted-foreground">
              {t('settingsPage.campus.description')}
            </p>
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-code`}>{t('settingsPage.campus.label')}</Label>
              <Input
                ref={inputRef}
                id={`${uid}-code`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                dir="ltr"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder={t('settingsPage.campus.placeholder')}
                className="w-full"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
              />
              {error && (
                <p id={errorId} role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {t('settingsPage.campus.cancel')}
              </Button>
              <Button type="submit" variant="secondary" disabled={redeem.isPending}>
                {redeem.isPending ? t('settingsPage.campus.submitting') : t('settingsPage.campus.submit')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  )
}
