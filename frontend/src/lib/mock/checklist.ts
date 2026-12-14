/**
 * Owned by P-2.1 (checklist). Mirrors `backend/app/services/checklist_service.py`:
 * items personalised by `newcomer_status`, per-user progress, half-up percents,
 * `completed_at` kept on re-completion and cleared on un-completion, notes only when sent.
 * Content keys come from `locales/en/content.json` (`checklist.<slug>.title|desc|why`).
 */
import type {
  ArrivalStage,
  ChecklistItemOut,
  ChecklistItemUpdate,
  ChecklistResponse,
  Milestone,
  MilestoneGroup,
  User,
} from '@/types/models'
import { currentUser, fail, featureState, saveDb, type MockRoute } from './db'

/** Same mapping as backend `focus_milestone_for` (issue #61). */
const ARRIVAL_FOCUS: Record<ArrivalStage, Milestone> = {
  before_arrival: 'PRE_ARRIVAL',
  week_1: 'WEEK_1',
  month_1_3: 'TERM_START',
  month_3_12: 'APARTMENT_HUNT',
  year_1_plus: 'FIRST_TAX',
}

function focusMilestoneFor(user: User): Milestone {
  return user.arrival_stage ? ARRIVAL_FOCUS[user.arrival_stage] : 'PRE_ARRIVAL'
}

type Status = NonNullable<User['newcomer_status']>
type SeedRow = [
  milestone: Milestone,
  slug: string,
  estMinutes: number,
  linkedLesson: string | null,
  targets: Status[],
  hasWhy?: false,
]

// Same order, minutes, lessons and audiences as backend/app/db/seed_data.py.
const SEED: SeedRow[] = [
  ['PRE_ARRIVAL', 'gather-documents', 30, null, []],
  ['PRE_ARRIVAL', 'research-transit-housing', 45, 'renting-in-ontario', []],
  ['PRE_ARRIVAL', 'learn-sin-banking-basics', 10, 'chequing-vs-savings', []],
  ['WEEK_1', 'apply-for-sin', 60, 'sin-and-cra-basics', []],
  ['WEEK_1', 'open-chequing-account', 45, 'chequing-vs-savings', []],
  ['WEEK_1', 'get-phone-plan', 30, null, []],
  ['WEEK_1', 'enable-phone-bill-reporting', 10, 'credit-scores-101', []],
  ['TERM_START', 'apply-first-credit-card', 30, 'credit-scores-101', []],
  ['TERM_START', 'setup-health-coverage', 30, null, []],
  ['TERM_START', 'setup-presto', 15, null, []],
  ['TERM_START', 'complete-credit-101', 5, 'credit-scores-101', []],
  ['APARTMENT_HUNT', 'learn-tenant-rights', 10, 'renting-in-ontario', []],
  ['APARTMENT_HUNT', 'build-rental-dossier', 40, 'avoiding-rental-scams', []],
  ['APARTMENT_HUNT', 'generate-landlord-report', 5, null, []],
  ['FIRST_TAX', 'register-cra-my-account', 20, 'sin-and-cra-basics', []],
  ['FIRST_TAX', 'file-first-tax-return', 90, 'filing-your-first-return', []],
  ['FIRST_TAX', 'learn-tfsa-rrsp', 5, 'tfsa-rrsp-fhsa', []],
  ['FIRST_TAX', 'refer-a-friend', 2, null, [], false],
  ['FIRST_TAX', 'confirm-student-tax-slips', 10, 'filing-your-first-return', ['international_student']],
  ['FIRST_TAX', 'canada-child-benefit', 30, 'filing-your-first-return', ['newcomer_family', 'permanent_resident']],
]

const MILESTONE_ORDER: Milestone[] = ['PRE_ARRIVAL', 'WEEK_1', 'TERM_START', 'APARTMENT_HUNT', 'FIRST_TAX']

type ItemSeed = Omit<ChecklistItemOut, 'completed' | 'completed_at' | 'notes'> & { targets: Status[] }

const ITEMS: ItemSeed[] = SEED.map(([milestone, slug, est_minutes, linked_lesson_slug, targets, hasWhy], index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  slug,
  milestone,
  sort_order:
    MILESTONE_ORDER.indexOf(milestone) * 100 + SEED.slice(0, index + 1).filter((r) => r[0] === milestone).length,
  title_key: `checklist.${slug}.title`,
  desc_key: `checklist.${slug}.desc`,
  why_order_key: hasWhy === false ? null : `checklist.${slug}.why`,
  est_minutes,
  linked_lesson_slug,
  targets,
}))

interface Progress {
  completed: boolean
  completed_at: string | null
  notes: string | null
}
type ChecklistState = Record<string, Record<string, Progress>> // userId -> itemId -> progress

const state = () => featureState<ChecklistState>('checklist', () => ({}))

/** Empty targets = everyone; otherwise the user's status must be listed. */
function isVisible(item: ItemSeed, user: User): boolean {
  return item.targets.length === 0 || (user.newcomer_status !== null && item.targets.includes(user.newcomer_status))
}

function toOut(item: ItemSeed, p: Progress | undefined): ChecklistItemOut {
  const { targets: _targets, ...rest } = item
  return { ...rest, completed: p?.completed ?? false, completed_at: p?.completed_at ?? null, notes: p?.notes ?? null }
}

/** Integer percentage rounded half-up, clamped 0..100 (backend `percent`). */
function percent(done: number, total: number): number {
  if (total <= 0) return 0
  return Math.max(0, Math.min(100, Math.floor((done * 200 + total) / (2 * total))))
}

function buildChecklist(user: User): ChecklistResponse {
  const done = state()[user.id] ?? {}
  let total = 0
  let completed = 0
  const milestones: MilestoneGroup[] = MILESTONE_ORDER.map((milestone) => {
    const items = ITEMS.filter((i) => i.milestone === milestone && isVisible(i, user))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => toOut(i, done[i.id]))
    const groupDone = items.filter((i) => i.completed).length
    total += items.length
    completed += groupDone
    return { milestone, items, completed: groupDone, total: items.length, percent: percent(groupDone, items.length) }
  })
  return {
    total,
    completed,
    overall_percent: percent(completed, total),
    milestones,
    focus_milestone: focusMilestoneFor(user),
  }
}

export const routes: MockRoute[] = [
  ['GET', /^\/checklist$/, () => buildChecklist(currentUser())],
  [
    'PATCH',
    /^\/checklist\/([^/]+)$/,
    ({ params, body }) => {
      const user = currentUser()
      const target = ITEMS.find((i) => i.id === params[0])
      if (!target || !isVisible(target, user)) fail(404, 'CHECKLIST_ITEM_NOT_FOUND', 'Checklist item not found')
      const update = (body ?? {}) as Partial<ChecklistItemUpdate>
      if (typeof update.completed !== 'boolean') fail(422, 'VALIDATION_ERROR', 'completed is required')
      if (typeof update.notes === 'string' && update.notes.length > 2000) {
        fail(422, 'VALIDATION_ERROR', 'notes must be at most 2000 characters')
      }
      const done = (state()[user.id] ??= {})
      const progress = (done[target.id] ??= { completed: false, completed_at: null, notes: null })
      if (update.completed) {
        if (!progress.completed || progress.completed_at === null) progress.completed_at = new Date().toISOString()
      } else {
        progress.completed_at = null
      }
      progress.completed = update.completed
      if ('notes' in update) progress.notes = update.notes ?? null
      saveDb()
      return toOut(target, progress)
    },
  ],
]
