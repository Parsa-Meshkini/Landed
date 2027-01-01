import type { ChecklistResponse } from '@/types/models'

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
