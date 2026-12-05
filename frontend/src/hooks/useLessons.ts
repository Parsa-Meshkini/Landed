import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, api } from '@/lib/api-client'
import type { LessonDetail, LessonListResponse, LessonSummary, QuizResult } from '@/types/models'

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

export function useLesson(slug: string | undefined) {
  return useQuery({
    queryKey: [...lessonsKey, slug] as const,
    queryFn: () => api.get<LessonDetail>(`/lessons/${slug}`),
    enabled: Boolean(slug),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  })
}

/** Grades the quiz on the server, then refreshes the hub, dashboard and this lesson. */
export function useSubmitQuiz(slug: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (answers: Record<string, string>) => api.post<QuizResult>(`/lessons/${slug}/quiz`, { answers }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: lessonsKey }),
  })
}

/** The lesson after `slug` in course order, or null when it is the last one. */
export function lessonAfter(data: LessonListResponse | undefined, slug: string): LessonSummary | null {
  if (!data) return null
  const ordered = data.modules.flatMap((m) => m.lessons).sort((a, b) => a.sort_order - b.sort_order)
  const index = ordered.findIndex((l) => l.slug === slug)
  return index >= 0 ? (ordered[index + 1] ?? null) : null
}
