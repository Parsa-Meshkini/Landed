/**
 * Remembers which onboarding step a signed-in user reached, so a reload (or coming back later)
 * resumes there instead of restarting at the language step with the saved answers prefilled.
 * The server profile is the fallback when nothing is stored (another browser, cleared storage).
 */
import type { User } from '@/types/models'

export const ONBOARDING_STEPS = 4
const LAST_STEP = ONBOARDING_STEPS - 1

const keyFor = (userId: string | number) => `landed.onboardingStep.${userId}`

function clamp(step: number): number {
  return Math.min(Math.max(Math.trunc(step), 0), LAST_STEP)
}

/** Furthest step the saved profile proves was completed. Language (step 0) always has a value. */
function stepFromProfile(user: Pick<User, 'newcomer_status' | 'arrival_stage'>): number {
  if (user.arrival_stage) return LAST_STEP
  if (user.newcomer_status) return 2
  return 0
}

export function readOnboardingStep(user: Pick<User, 'id' | 'newcomer_status' | 'arrival_stage'>): number {
  try {
    const raw = localStorage.getItem(keyFor(user.id))
    if (raw !== null && /^\d+$/.test(raw)) return clamp(Number(raw))
  } catch {
    /* storage unavailable: fall back to the profile */
  }
  return stepFromProfile(user)
}

export function saveOnboardingStep(userId: string | number, step: number): void {
  try {
    localStorage.setItem(keyFor(userId), String(clamp(step)))
  } catch {
    /* ignore */
  }
}

export function clearOnboardingStep(userId: string | number): void {
  try {
    localStorage.removeItem(keyFor(userId))
  } catch {
    /* ignore */
  }
}
