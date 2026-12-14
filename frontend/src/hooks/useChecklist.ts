import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ChecklistItem, ChecklistResponse } from '@/types/models'

export const checklistKey = ['checklist'] as const

export function useChecklist() {
  return useQuery({ queryKey: checklistKey, queryFn: () => api.get<ChecklistResponse>('/checklist') })
}

/** First incomplete item from `focus_milestone` onward (issue #61), or null when done. */
export function nextIncompleteItem(data: ChecklistResponse | undefined): ChecklistItem | null {
  if (!data) return null
  const focusIndex = data.milestones.findIndex((g) => g.milestone === data.focus_milestone)
  const start = focusIndex >= 0 ? focusIndex : 0
  for (const milestone of data.milestones.slice(start)) {
    const found = [...milestone.items].sort((a, b) => a.sort_order - b.sort_order).find((i) => !i.completed)
    if (found) return found
  }
  // Everything from focus onward is done: fall back to any earlier leftover.
  for (const milestone of data.milestones.slice(0, start)) {
    const found = [...milestone.items].sort((a, b) => a.sort_order - b.sort_order).find((i) => !i.completed)
    if (found) return found
  }
  return null
}

/** Integer percent rounded half-up and clamped, identical to the backend's `percent()`. */
export function percentOf(done: number, total: number): number {
  if (total <= 0) return 0
  return Math.max(0, Math.min(100, Math.floor((done * 200 + total) / (2 * total))))
}

/** Pure cache transform: flip one item and recompute milestone and overall totals. */
export function applyToggle(data: ChecklistResponse, itemId: string, completed: boolean): ChecklistResponse {
  const milestones = data.milestones.map((group) => {
    if (!group.items.some((i) => i.id === itemId)) return group
    const items = group.items.map((i) =>
      i.id === itemId
        ? { ...i, completed, completed_at: completed ? (i.completed_at ?? new Date().toISOString()) : null }
        : i,
    )
    const done = items.filter((i) => i.completed).length
    return { ...group, items, completed: done, percent: percentOf(done, group.total) }
  })
  const completedTotal = milestones.reduce((sum, g) => sum + g.completed, 0)
  return { ...data, milestones, completed: completedTotal, overall_percent: percentOf(completedTotal, data.total) }
}

interface ToggleVars {
  id: string
  completed: boolean
}

const toggleKey = ['checklist', 'toggle'] as const

/** Optimistic toggle: instant cache update, rollback on failure, refetch once the last toggle settles. */
export function useToggleChecklistItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: toggleKey,
    mutationFn: ({ id, completed }: ToggleVars) =>
      api.patch<ChecklistItem>(`/checklist/${id}`, { completed }),
    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey: checklistKey })
      const previous = queryClient.getQueryData<ChecklistResponse>(checklistKey)
      if (previous) queryClient.setQueryData(checklistKey, applyToggle(previous, id, completed))
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(checklistKey, context.previous)
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: toggleKey }) <= 1) {
        void queryClient.invalidateQueries({ queryKey: checklistKey })
      }
    },
  })
}
