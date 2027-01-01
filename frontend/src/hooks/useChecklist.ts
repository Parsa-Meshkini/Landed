import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { applyToggle } from '@/lib/checklist-toggle'
import { fetchChecklist, saveToggle } from '@/lib/offline'
import type { ChecklistItem, ChecklistResponse } from '@/types/models'

export const checklistKey = ['checklist'] as const

export function useChecklist() {
  return useQuery({ queryKey: checklistKey, queryFn: fetchChecklist })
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
    mutationFn: ({ id, completed }: ToggleVars) => saveToggle(id, completed),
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
