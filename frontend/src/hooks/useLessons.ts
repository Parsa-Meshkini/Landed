import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { LessonSummary } from '@/types/models'

export const lessonsKey = ['lessons'] as const

export function useLessons() {
  return useQuery({ queryKey: lessonsKey, queryFn: () => api.get<LessonSummary[]>('/lessons') })
}

/** First lesson (module order) that is not completed yet, or null. */
export function nextLesson(lessons: LessonSummary[] | undefined): LessonSummary | null {
  if (!lessons) return null
  return [...lessons].sort((a, b) => a.sort_order - b.sort_order).find((l) => !l.completed) ?? null
}
