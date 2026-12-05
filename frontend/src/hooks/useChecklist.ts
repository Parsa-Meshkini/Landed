import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ChecklistItem, ChecklistResponse } from '@/types/models'

export const checklistKey = ['checklist'] as const

export function useChecklist() {
  return useQuery({ queryKey: checklistKey, queryFn: () => api.get<ChecklistResponse>('/checklist') })
}

/** First incomplete item in milestone then sort order, or null when everything is done. */
export function nextIncompleteItem(data: ChecklistResponse | undefined): ChecklistItem | null {
  if (!data) return null
  for (const milestone of data.milestones) {
    const found = [...milestone.items].sort((a, b) => a.sort_order - b.sort_order).find((i) => !i.completed)
    if (found) return found
  }
  return null
}
