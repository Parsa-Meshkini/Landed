import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { LessonListResponse, LessonSummary } from '@/types/models'

export const lessonsKey = ['lessons'] as const

export function useLessons() {
  return useQuery({ queryKey: lessonsKey, queryFn: () => api.get<LessonListResponse>('/lessons') })
}

/** First lesson (by sort order across modules) that is not completed yet, or null. */
export function nextLesson(data: LessonListResponse | undefined): LessonSummary | null {
  if (!data) return null
  return (
    data.modules
      .flatMap((m) => m.lessons)
      .sort((a, b) => a.sort_order - b.sort_order)
      .find((l) => !l.completed) ?? null
  )
}

export function lessonCount(data: LessonListResponse | undefined): number {
  return data ? data.modules.reduce((n, m) => n + m.lessons.length, 0) : 0
}
