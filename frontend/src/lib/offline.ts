import { useSyncExternalStore } from 'react'
import { applyToggle } from '@/lib/checklist-toggle'
import { api, ApiError, refreshUnreachable } from '@/lib/api-client'
import type { AppUser, ChecklistResponse, LessonDetail, LessonListResponse } from '@/types/models'

/**
 * Offline copy (#71): what a newcomer needs before they have a phone plan, meaning the checklist and
 * the lessons. Kept in localStorage for the signed-in user only and removed on sign-out. Credit,
 * budget and reports are never stored: money data stays live and private.
 */
const KEY = 'landed.offline'
/** Same lifetime as the refresh cookie: past it the user would have to sign in again anyway. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

interface OfflineCopy {
  savedAt: number
  user: AppUser
  checklist?: ChecklistResponse
  lessons?: LessonListResponse
  lessonDetails: Record<string, LessonDetail>
  /** When every lesson was last downloaded, so they open offline without being visited first. */
  lessonsSavedAt?: number
  /** Checklist ticks made offline, by item id, waiting to be sent. */
  pending: Record<string, boolean>
}

function read(): OfflineCopy | null {
  try {
    const copy = JSON.parse(localStorage.getItem(KEY) ?? 'null') as OfflineCopy | null
    return copy?.user?.id && Date.now() - copy.savedAt < MAX_AGE_MS ? copy : null
  } catch {
    return null
  }
}

function write(copy: OfflineCopy) {
  try {
    localStorage.setItem(KEY, JSON.stringify(copy))
  } catch {
    // Storage full or blocked: the app simply has no offline copy.
  }
}

/** Changes the copy only while one is open, so a late response can't recreate it after sign-out. */
function update(change: (copy: OfflineCopy) => void) {
  const copy = read()
  if (!copy) return
  change(copy)
  write(copy)
}

/** Called on every sign-in or restored session. Another person's copy is replaced. */
export function openOfflineCopy(user: AppUser) {
  const previous = read()
  const kept = previous?.user.id === user.id ? previous : { lessonDetails: {}, pending: {} }
  // Contact details aren't needed to read lessons, so they stay off the device.
  write({ ...kept, savedAt: Date.now(), user: { ...user, email: '', city: null } })
}

export function clearOfflineCopy() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage blocked: nothing was saved either.
  }
}


/** After a failed session restore: the saved user, if the API simply couldn't be reached. */
export function restoreOfflineUser(): AppUser | null {
  if (!refreshUnreachable()) return null
  setOffline(true)
  return read()?.user ?? null
}

export const hasPendingToggles = () => Object.keys(read()?.pending ?? {}).length > 0

// --------------------------------------------------------------------------- connection state
let offline = typeof navigator !== 'undefined' && navigator.onLine === false
const listeners = new Set<() => void>()

export const isOffline = () => offline

export function setOffline(value: boolean) {
  if (offline === value) return
  offline = value
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

/** True while the API can't be reached. */
export const useOffline = () => useSyncExternalStore(subscribe, isOffline)

/** No answer from the API: fetch failed, or the proxy in front of it says the API is down. */
export function isUnreachable(error: unknown): boolean {
  if (error instanceof ApiError) return error.status >= 502 && error.status <= 504
  return error instanceof TypeError
}

// --------------------------------------------------------------------------- reading
/** Live data when the API answers (and save it), the saved copy when it can't be reached. */
async function liveOrSaved<T>(
  path: string,
  save: (copy: OfflineCopy, data: T) => void,
  saved: (copy: OfflineCopy) => T | undefined,
): Promise<T> {
  try {
    const data = await api.get<T>(path)
    setOffline(false)
    update((copy) => save(copy, data))
    return data
  } catch (error) {
    if (!isUnreachable(error)) throw error
    setOffline(true)
    const copy = read()
    const data = copy ? saved(copy) : undefined
    if (data === undefined) throw error
    return data
  }
}

const withPending = (data: ChecklistResponse) =>
  Object.entries(read()?.pending ?? {}).reduce((acc, [id, completed]) => applyToggle(acc, id, completed), data)

export const fetchChecklist = async () =>
  withPending(
    await liveOrSaved<ChecklistResponse>(
      '/checklist',
      (copy, data) => (copy.checklist = data),
      (copy) => copy.checklist,
    ),
  )

export const fetchLessons = () =>
  liveOrSaved<LessonListResponse>(
    '/lessons',
    (copy, data) => (copy.lessons = data),
    (copy) => copy.lessons,
  )

export const fetchLesson = (slug: string) =>
  liveOrSaved<LessonDetail>(
    `/lessons/${slug}`,
    (copy, data) => (copy.lessonDetails[slug] = data),
    (copy) => copy.lessonDetails[slug],
  )

const LESSONS_REFRESH_MS = 7 * 24 * 60 * 60 * 1000

/** Downloads every lesson once a week, one at a time, so they all open offline. */
export async function saveAllLessons() {
  const copy = read()
  if (!copy || Date.now() - (copy.lessonsSavedAt ?? 0) < LESSONS_REFRESH_MS) return
  const list = await fetchLessons()
  for (const { slug } of list.modules.flatMap((m) => m.lessons)) await fetchLesson(slug)
  if (!isOffline()) update((c) => (c.lessonsSavedAt = Date.now()))
}

// --------------------------------------------------------------------------- checklist ticks
/** Saves a tick, or keeps it on the device until the API can be reached. */
export async function saveToggle(id: string, completed: boolean): Promise<void> {
  try {
    await api.patch(`/checklist/${id}`, { completed })
    update((copy) => delete copy.pending[id])
  } catch (error) {
    if (!isUnreachable(error) || !read()?.checklist) throw error
    setOffline(true)
    update((copy) => (copy.pending[id] = completed))
  }
}

/** Sends the ticks made offline. Stops, keeping the rest, if the API can't take them right now. */
export async function sendPendingToggles(): Promise<void> {
  for (const [id, completed] of Object.entries(read()?.pending ?? {})) {
    try {
      await api.patch(`/checklist/${id}`, { completed })
    } catch (error) {
      // Only a step that no longer exists is dropped; anything else is worth another try.
      if (!(error instanceof ApiError && error.status === 404)) return
    }
    // Unless it was ticked again while this was being sent.
    update((copy) => copy.pending[id] === completed && delete copy.pending[id])
  }
}
