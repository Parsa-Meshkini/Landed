import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RICH_PROGRESS_KEY, useRichLessonProgress } from '@/hooks/useRichLessonProgress'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('useRichLessonProgress', () => {
  it('starts empty, persists and restores', () => {
    const { result, unmount } = renderHook(() => useRichLessonProgress('a'))
    expect(result.current.progress).toEqual({ sectionsSeen: [], completed: false, bestScore: null })
    act(() => result.current.markSeen(2))
    act(() => result.current.markSeen(0))
    act(() => result.current.recordScore(3, false))
    act(() => result.current.recordScore(5, true))
    act(() => result.current.recordScore(2, false))
    expect(JSON.parse(localStorage.getItem(RICH_PROGRESS_KEY)!).a).toEqual({ sectionsSeen: [0, 2], completed: true, bestScore: 5 })
    unmount()
    const again = renderHook(() => useRichLessonProgress('a'))
    expect(again.result.current.progress.bestScore).toBe(5)
  })

  it('works in memory when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    const { result } = renderHook(() => useRichLessonProgress('a'))
    act(() => result.current.recordScore(4, true))
    expect(result.current.progress).toMatchObject({ completed: true, bestScore: 4 })
  })

  it('ignores corrupt stored data', () => {
    localStorage.setItem(RICH_PROGRESS_KEY, '{not json')
    const { result } = renderHook(() => useRichLessonProgress('a'))
    expect(result.current.progress.completed).toBe(false)
  })
})
