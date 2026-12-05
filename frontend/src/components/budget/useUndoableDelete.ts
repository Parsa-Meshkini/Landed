import { useCallback, useEffect, useRef, useState } from 'react'
import { useDeleteEntry } from '@/hooks/useBudget'
import type { BudgetEntryOut } from '@/types/models'

export const UNDO_MS = 5000

/**
 * Delete with an undo window. The entry disappears at once (the page filters it out of every
 * view); the DELETE request is only sent when the window closes, or when the user moves on.
 */
export function useUndoableDelete(month: string) {
  const remove = useDeleteEntry(month)
  const [pending, setPending] = useState<BudgetEntryOut | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRef = useRef<BudgetEntryOut | null>(null)
  const mutate = remove.mutate

  const commit = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const entry = pendingRef.current
    pendingRef.current = null
    setPending(null)
    if (entry) mutate(entry.id)
  }, [mutate])

  const start = useCallback(
    (entry: BudgetEntryOut) => {
      commit() // an earlier pending delete is final once another one starts
      pendingRef.current = entry
      setPending(entry)
      timer.current = setTimeout(commit, UNDO_MS)
    },
    [commit],
  )

  const undo = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    pendingRef.current = null
    setPending(null)
  }, [])

  // Month change or leaving the page: finish the delete rather than silently dropping it.
  useEffect(() => commit, [commit, month])

  return { pending, start, undo, commit, error: remove.isError, resetError: remove.reset }
}
