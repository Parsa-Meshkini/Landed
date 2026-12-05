import { Ban, CheckCircle2, Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'

export type DisplayStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'VALID'

const CONFIG = {
  ACTIVE: { variant: 'success', Icon: CheckCircle2, key: 'ACTIVE' },
  VALID: { variant: 'success', Icon: CheckCircle2, key: 'VALID' },
  EXPIRED: { variant: 'neutral', Icon: Clock, key: 'EXPIRED' },
  REVOKED: { variant: 'outline', Icon: Ban, key: 'REVOKED' },
} as const

/** Status is always icon + text, never colour alone. */
export function StatusBadge({ status, className }: { status: DisplayStatus; className?: string }) {
  const { t } = useTranslation()
  const { variant, Icon, key } = CONFIG[status]
  return (
    <Badge variant={variant} className={`gap-1.5 py-1 ${className ?? ''}`} data-testid="report-status" data-status={status}>
      <Icon aria-hidden className="size-3.5" />
      {t(`reportsPage.status.${key}`)}
    </Badge>
  )
}
