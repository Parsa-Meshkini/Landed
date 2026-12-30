import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/useAuth'
import { useDeleteAccount } from '@/hooks/usePrivacy'

const CONFIRM_WORD = 'DELETE'

function DeleteDialog({ email, onClose }: { email: string; onClose: () => void }) {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const remove = useDeleteAccount()
  const [typed, setTyped] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    inputRef.current?.focus()
    return () => opener?.focus()
  }, [])

  const value = typed.trim()
  const matches = value === CONFIRM_WORD || value.toLowerCase() === email.toLowerCase()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!matches || remove.isPending) return
    remove.mutate(undefined, {
      onSuccess: ({ subscription_cancellation }) => {
        // Leave first so the protected route never flashes, then clear the local session.
        navigate('/login', { replace: true, state: { accountDeleted: subscription_cancellation } })
        void logout().catch(() => undefined)
      },
    })
  }

  // Escape closes; Tab is kept inside the dialog.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !remove.isPending) {
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const items = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input')
    if (!items?.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-navy/60 p-4" onKeyDown={onKeyDown}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-body"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-lg border bg-card p-6"
      >
        <h2 id="delete-dialog-title" className="text-xl font-semibold">
          {t('privacyPage.delete.dialog.title')}
        </h2>
        <p id="delete-dialog-body" className="mt-2 text-sm text-muted-foreground">
          {t('privacyPage.delete.dialog.body')}
        </p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="delete-confirm">{t('privacyPage.delete.dialog.prompt', { email, word: CONFIRM_WORD })}</Label>
            <Input
              id="delete-confirm"
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              dir="ltr"
              aria-label={t('privacyPage.delete.dialog.inputLabel')}
            />
          </div>
          {remove.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {remove.error.message || t('privacyPage.delete.dialog.error')}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={remove.isPending}>
              {t('privacyPage.delete.dialog.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={!matches || remove.isPending}
              className="bg-destructive text-cream hover:bg-destructive/90"
            >
              {remove.isPending ? t('privacyPage.delete.dialog.deleting') : t('privacyPage.delete.dialog.confirm')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function DeleteAccountSection() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  return (
    <section aria-labelledby="privacy-delete" className="border-t py-7">
      <div className="rounded-lg border border-destructive p-5">
        <h2 id="privacy-delete" className="text-xl font-semibold text-destructive">
          {t('privacyPage.delete.title')}
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">{t('privacyPage.delete.body')}</p>
        <Button variant="outline" className="border-destructive text-destructive" onClick={() => setOpen(true)}>
          {t('privacyPage.delete.button')}
        </Button>
      </div>
      {open ? <DeleteDialog email={user?.email ?? ''} onClose={() => setOpen(false)} /> : null}
    </section>
  )
}
