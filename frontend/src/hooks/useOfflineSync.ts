import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { checklistKey } from '@/hooks/useChecklist'
import { lessonsKey } from '@/hooks/useLessons'
import { getAccessToken, refreshTokens, refreshUnreachable } from '@/lib/api-client'
import { fetchChecklist, hasPendingToggles, isOffline, saveAllLessons, sendPendingToggles, setOffline } from '@/lib/offline'
import type { TokenResponse } from '@/types/models'

const RETRY_MS = 30_000
/** Leaves the first page load alone before downloading the lessons. */
const SAVE_LESSONS_DELAY_MS = 5_000

/** While signed in: keeps the offline copy filled, and catches up once the API is back (#71). */
export function useOfflineSync(
  signedIn: boolean,
  startSession: (response: TokenResponse) => unknown,
  endSession: () => void,
) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!signedIn) return
    let stopped = false
    let running = false

    async function sync() {
      if (running || (!isOffline() && !hasPendingToggles())) return
      running = true
      try {
        if (!getAccessToken()) {
          // The app was opened offline, so the session still has to be restored.
          const refreshed = await refreshTokens()
          if (stopped) return
          if (!refreshed) return void (refreshUnreachable() || endSession())
          startSession(refreshed)
        }
        await sendPendingToggles()
        if (stopped) return
        // Also the connection check: fetching the checklist updates the offline state.
        await queryClient.fetchQuery({ queryKey: checklistKey, queryFn: fetchChecklist, staleTime: 0 })
        if (!isOffline()) await queryClient.invalidateQueries({ queryKey: lessonsKey })
      } catch {
        // Tried again on the next event or tick.
      } finally {
        running = false
      }
    }

    const onOffline = () => setOffline(true)
    const onReturn = () => void sync()
    const timer = window.setInterval(onReturn, RETRY_MS)
    const saveTimer = window.setTimeout(() => void saveAllLessons().catch(() => undefined), SAVE_LESSONS_DELAY_MS)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onReturn)
    document.addEventListener('visibilitychange', onReturn)
    onReturn()
    return () => {
      stopped = true
      window.clearInterval(timer)
      window.clearTimeout(saveTimer)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onReturn)
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [signedIn, queryClient, startSession, endSession])
}
