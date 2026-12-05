import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { billingErrorKey, useCheckout, usePortal } from '@/hooks/useBilling'
import { CampusPassDialog } from './CampusPassDialog'
import { useFormatters } from './format'
import { PlanCards } from './PlanCards'
import { describePlan } from './planState'
import { redirectTo } from './redirect'

const TIER_LABEL = { FREE: 'free', PLUS: 'plus', CAMPUS_PASS: 'campus' } as const

export function PlanSection() {
  const { t } = useTranslation()
  const { user, updateProfile } = useAuth()
  const { date } = useFormatters()
  const [params, setParams] = useSearchParams()
  const [returned] = useState(() => params.get('checkout'))
  const [dialogOpen, setDialogOpen] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const checkout = useCheckout()
  const portal = usePortal()

  const view = useMemo(() => (user ? describePlan(user.plan) : null), [user])

  // Back from Stripe: drop the query param, then refresh the plan (the webhook can lag a moment).
  useEffect(() => {
    if (!returned) return
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('checkout')
        return next
      },
      { replace: true },
    )
    if (returned !== 'success') return
    let cancelled = false
    let attempts = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = async () => {
      try {
        const updated = await updateProfile({})
        if (cancelled || updated.plan.is_plus) return
      } catch {
        // Retry below.
      }
      if (!cancelled && ++attempts < 5) timer = setTimeout(() => void tick(), 2000)
    }
    void tick()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!user || !view) return null

  async function go(start: () => Promise<{ url: string }>) {
    setError(null)
    try {
      const { url } = await start()
      setRedirecting(true)
      redirectTo(url)
    } catch (e) {
      setError(t(billingErrorKey(e)))
    }
  }

  const tierName = t(`shell.plan.${TIER_LABEL[view.tier]}`)
  const statusDate = view.endedOn ?? view.date
  const busy = checkout.isPending || redirecting
  const banner =
    returned === 'success'
      ? t(user.plan.is_plus ? 'settingsPage.checkout.done' : 'settingsPage.checkout.confirming')
      : returned === 'cancelled' || returned === 'cancel'
        ? t('settingsPage.checkout.cancelled')
        : null

  return (
    <div className="space-y-5">
      {banner && (
        <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm" data-testid="checkout-banner">
          {banner}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-5">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted-foreground">{t('settingsPage.plan.current')}</p>
          <p className="flex items-center gap-2 font-display text-xl font-semibold">
            {tierName}
            {view.tier !== 'FREE' && <Badge variant="success">{t('settingsPage.plan.active')}</Badge>}
          </p>
          <p className="text-sm" data-testid="plan-status">
            {t(`settingsPage.plan.status.${view.statusKey}`, {
              date: statusDate ? date(statusDate) : '',
            })}
          </p>
        </div>
        {view.canManage && (
          <Button variant="outline" disabled={portal.isPending} onClick={() => void go(() => portal.mutateAsync())}>
            {portal.isPending ? t('settingsPage.plan.opening') : t('settingsPage.plan.manage')}
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <PlanCards
        current={view.tier}
        canUpgrade={view.canUpgrade}
        upgrading={busy}
        onUpgrade={() => void go(() => checkout.mutateAsync())}
        onRedeem={() => setDialogOpen(true)}
      />

      <p className="text-sm text-muted-foreground">{t('settingsPage.plan.note')}</p>

      {dialogOpen && <CampusPassDialog onClose={() => setDialogOpen(false)} />}
    </div>
  )
}
