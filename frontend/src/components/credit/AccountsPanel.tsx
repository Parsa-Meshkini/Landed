import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useCreateCreditAccount, useUpdateCreditAccount } from '@/hooks/useCreditOverview'
import type { CreditAccountOut, CreditAccountType } from '@/types/models'
import { AccountForm, type AccountValues } from './AccountForm'
import { errorMessage, formatCents } from './format'

type Editing = { kind: 'add'; type: CreditAccountType } | { kind: 'edit'; id: string } | null

export function AccountsPanel({ accounts }: { accounts: CreditAccountOut[] }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const create = useCreateCreditAccount()
  const update = useUpdateCreditAccount()
  const [editing, setEditing] = useState<Editing>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const has = (type: CreditAccountType) => accounts.some((a) => a.type === type)
  const close = () => {
    setEditing(null)
    setFormError(null)
  }

  function add(type: CreditAccountType, values: AccountValues) {
    setFormError(null)
    create.mutate(
      { type, ...values },
      {
        onSuccess: () => {
          close()
          setNotice({ kind: 'ok', text: t('creditPage.accounts.saved') })
        },
        onError: (err) => setFormError(errorMessage(t, err)),
      },
    )
  }

  function edit(id: string, values: AccountValues) {
    setFormError(null)
    update.mutate(
      { id, ...values },
      {
        onSuccess: () => {
          close()
          setNotice({ kind: 'ok', text: t('creditPage.accounts.updated') })
        },
        onError: (err) => setFormError(errorMessage(t, err)),
      },
    )
  }

  function toggle(account: CreditAccountOut) {
    setNotice(null)
    update.mutate(
      { id: account.id, active: !account.active },
      {
        onSuccess: () =>
          setNotice({ kind: 'ok', text: t(account.active ? 'creditPage.accounts.paused_done' : 'creditPage.accounts.resumed_done') }),
        onError: (err) => setNotice({ kind: 'error', text: errorMessage(t, err) }),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div role="status" aria-live="polite" className="min-h-5 text-sm">
        {notice ? <p className={notice.kind === 'ok' ? 'text-success' : 'text-destructive'}>{notice.text}</p> : null}
      </div>

      {accounts.length === 0 && !editing ? (
        <div className="space-y-4 rounded-lg border border-dashed p-5" data-testid="credit-accounts-empty">
          <div>
            <p className="font-display text-base font-semibold">{t('creditPage.accounts.emptyTitle')}</p>
            <p className="mt-1 max-w-prose text-sm text-muted-foreground">{t('creditPage.accounts.emptyBody')}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button className="h-auto min-h-11 whitespace-normal py-2" onClick={() => setEditing({ kind: 'add', type: 'PHONE_BILL' })}>{t('creditPage.accounts.addPhone')}</Button>
            <Button variant="outline" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => setEditing({ kind: 'add', type: 'SECURED_LINE' })}>
              {t('creditPage.accounts.addSecured')}
            </Button>
          </div>
        </div>
      ) : null}

      {accounts.length > 0 ? (
        <ul className="divide-y rounded-lg border bg-card">
          {accounts.map((a) =>
            editing?.kind === 'edit' && editing.id === a.id ? (
              <li key={a.id} className="p-3">
                <AccountForm
                  type={a.type}
                  account={a}
                  pending={update.isPending}
                  error={formError}
                  onSubmit={(v) => edit(a.id, v)}
                  onCancel={close}
                />
              </li>
            ) : (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3" data-testid="credit-account">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {a.provider_name}
                    <Badge variant={a.active ? 'success' : 'neutral'}>
                      {t(a.active ? 'creditPage.accounts.active' : 'creditPage.accounts.paused')}
                    </Badge>
                  </p>
                  <p className="tabular text-sm text-muted-foreground">
                    {t(`creditPage.accounts.type.${a.type}`)} · {t('creditPage.accounts.perMonth', { amount: formatCents(a.monthly_amount_cents, locale) })} ·{' '}
                    {t('creditPage.accounts.billingDay', { day: a.billing_day })}
                  </p>
                  {!a.active ? <p className="text-xs text-muted-foreground">{t('creditPage.accounts.pausedNote')}</p> : null}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="min-h-11" onClick={() => { setNotice(null); setFormError(null); setEditing({ kind: 'edit', id: a.id }) }}
                    aria-label={`${t('creditPage.accounts.edit')} ${a.provider_name}`}>
                    {t('creditPage.accounts.edit')}
                  </Button>
                  <Button variant="outline" size="sm" className="min-h-11" onClick={() => toggle(a)}
                    aria-label={`${t(a.active ? 'creditPage.accounts.pause' : 'creditPage.accounts.resume')} ${a.provider_name}`}>
                    {t(a.active ? 'creditPage.accounts.pause' : 'creditPage.accounts.resume')}
                  </Button>
                </div>
              </li>
            ),
          )}
        </ul>
      ) : null}

      {editing?.kind === 'add' ? (
        <AccountForm
          type={editing.type}
          pending={create.isPending}
          error={formError}
          onSubmit={(v) => add(editing.type, v)}
          onCancel={close}
        />
      ) : null}

      {accounts.length > 0 && !editing && (!has('PHONE_BILL') || !has('SECURED_LINE')) ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {!has('PHONE_BILL') ? (
            <Button variant="outline" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => { setNotice(null); setEditing({ kind: 'add', type: 'PHONE_BILL' }) }}>
              {t('creditPage.accounts.addPhone')}
            </Button>
          ) : null}
          {!has('SECURED_LINE') ? (
            <Button variant="outline" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => { setNotice(null); setEditing({ kind: 'add', type: 'SECURED_LINE' }) }}>
              {t('creditPage.accounts.addSecured')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
