import { useCallback, useState } from 'react'

export const RICH_PROGRESS_KEY = 'landed.richLessons'

export interface RichProgress {
  sectionsSeen: number[]
  completed: boolean
  bestScore: number | null
}
export type RichProgressMap = Record<string, RichProgress>

const empty = (): RichProgress => ({ sectionsSeen: [], completed: false, bestScore: null })

export function readRichProgress(): RichProgressMap {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RICH_PROGRESS_KEY) ?? '{}')
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    return parsed as RichProgressMap
  } catch {
    return {}
  }
}

/** Progress for one guided lesson, kept in localStorage. Works (in memory) if storage is unavailable. */
export function useRichLessonProgress(slug: string) {
  const [map, setMap] = useState<RichProgressMap>(readRichProgress)

  const update = useCallback(
    (fn: (p: RichProgress) => RichProgress) => {
      setMap((prev) => {
        const next = { ...prev, [slug]: fn({ ...empty(), ...prev[slug] }) }
        try {
          localStorage.setItem(RICH_PROGRESS_KEY, JSON.stringify(next))
        } catch {
          // storage unavailable: keep progress in memory only
        }
        return next
      })
    },
    [slug],
  )

  const markSeen = useCallback(
    (index: number) =>
      update((p) => (p.sectionsSeen.includes(index) ? p : { ...p, sectionsSeen: [...p.sectionsSeen, index].sort((a, b) => a - b) })),
    [update],
  )
  const recordScore = useCallback(
    (score: number, passed: boolean) =>
      update((p) => ({
        ...p,
        bestScore: p.bestScore === null ? score : Math.max(p.bestScore, score),
        completed: p.completed || passed,
      })),
    [update],
  )

  return { progress: { ...empty(), ...map[slug] }, markSeen, recordScore }
}
