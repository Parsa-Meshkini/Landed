import { WifiOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useOffline } from '@/lib/offline'

export function OfflineBanner() {
  const { t } = useTranslation()
  const offline = useOffline()
  return (
    // Always mounted: screen readers only announce changes inside an existing live region.
    <div aria-live="polite">
      {offline && (
        <p className="flex items-start gap-3 border-b bg-muted px-4 py-3 text-sm md:px-8">
          <WifiOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t('shell.offline.banner')}
        </p>
      )}
    </div>
  )
}
