/**
 * Owned by P-2.1 (checklist). Minimal contract-faithful GET/PATCH so the dashboard renders;
 * P-2.1 extends it (notes, linked-lesson sync, plan gating, ...). Content keys come from
 * `locales/en/content.json` (`checklist.<slug>.title|desc|why`).
 */
import type { ChecklistItemOut, ChecklistItemUpdate, ChecklistResponse, Milestone } from '@/types/models'
import { currentUser, fail, featureState, saveDb, type MockRoute } from './db'

type SeedRow = [milestone: Milestone, slug: string, estMinutes: number, linkedLesson: string | null, hasWhy?: false]

const SEED: SeedRow[] = [
  ['PRE_ARRIVAL', 'gather-documents', 30, null],
  ['PRE_ARRIVAL', 'research-transit-housing', 45, null],
  ['PRE_ARRIVAL', 'learn-sin-banking-basics', 10, 'sin-and-cra-basics'],
  ['WEEK_1', 'apply-for-sin', 20, 'sin-and-cra-basics'],
  ['WEEK_1', 'open-chequing-account', 40, 'chequing-vs-savings'],
  ['WEEK_1', 'get-phone-plan', 25, null],
  ['WEEK_1', 'enable-phone-bill-reporting', 5, null],
  ['TERM_START', 'setup-health-coverage', 30, null],
  ['TERM_START', 'setup-presto', 10, null],
  ['TERM_START', 'complete-credit-101', 3, 'credit-scores-101'],
  ['TERM_START', 'apply-first-credit-card', 25, 'credit-utilization'],
  ['TERM_START', 'learn-tfsa-rrsp', 5, 'tfsa-rrsp-fhsa'],
  ['APARTMENT_HUNT', 'learn-tenant-rights', 5, 'renting-in-ontario'],
  ['APARTMENT_HUNT', 'build-rental-dossier', 30, 'avoiding-rental-scams'],
  ['APARTMENT_HUNT', 'generate-landlord-report', 10, null],
  ['FIRST_TAX', 'register-cra-my-account', 20, null],
  ['FIRST_TAX', 'confirm-student-tax-slips', 15, null],
  ['FIRST_TAX', 'file-first-tax-return', 60, 'filing-your-first-return'],
  ['FIRST_TAX', 'canada-child-benefit', 20, null],
  ['FIRST_TAX', 'refer-a-friend', 5, null, false],
]

const MILESTONE_ORDER: Milestone[] = ['PRE_ARRIVAL', 'WEEK_1', 'TERM_START', 'APARTMENT_HUNT', 'FIRST_TAX']

type ItemSeed = Omit<ChecklistItemOut, 'completed' | 'completed_at' | 'notes'>

const ITEMS: ItemSeed[] = SEED.map(([milestone, slug, est_minutes, linked_lesson_slug, hasWhy], index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  slug,
  milestone,
  sort_order: SEED.slice(0, index).filter((r) => r[0] === milestone).length + 1,
  title_key: `checklist.${slug}.title`,
  desc_key: `checklist.${slug}.desc`,
  why_order_key: hasWhy === false ? null : `checklist.${slug}.why`,
  est_minutes,
  linked_lesson_slug,
}))

interface Progress {
  completed_at: string
  notes: string | null
}
type ChecklistState = Record<string, Record<string, Progress>> // userId -> itemId -> progress

const state = () => featureState<ChecklistState>('checklist', () => ({}))

function withProgress(item: ItemSeed, done: Record<string, Progress>): ChecklistItemOut {
  const p = done[item.id]
  return { ...item, completed: Boolean(p), completed_at: p?.completed_at ?? null, notes: p?.notes ?? null }
}

function buildChecklist(userId: string): ChecklistResponse {
  const done = state()[userId] ?? {}
  const milestones = MILESTONE_ORDER.map((milestone) => {
    const items = ITEMS.filter((i) => i.milestone === milestone).map((i) => withProgress(i, done))
    const completed = items.filter((i) => i.completed).length
    return { milestone, items, completed, total: items.length, percent: Math.round((completed / items.length) * 100) }
  })
  const completed = milestones.reduce((sum, m) => sum + m.completed, 0)
  return { total: ITEMS.length, completed, overall_percent: Math.round((completed / ITEMS.length) * 100), milestones }
}

export const routes: MockRoute[] = [
  ['GET', /^\/checklist$/, () => buildChecklist(currentUser().id)],
  [
    'PATCH',
    /^\/checklist\/([^/]+)$/,
    ({ params, body }) => {
      const userId = currentUser().id
      const target = ITEMS.find((i) => i.id === params[0])
      if (!target) fail(404, 'NOT_FOUND', 'Checklist item not found.')
      const update = body as ChecklistItemUpdate
      const done = (state()[userId] ??= {})
      const existing = done[target.id]
      if (update.completed === false) delete done[target.id]
      else if (update.completed === true || update.notes !== undefined) {
        done[target.id] = {
          completed_at: existing?.completed_at ?? new Date().toISOString(),
          notes: update.notes === undefined ? (existing?.notes ?? null) : update.notes,
        }
      }
      saveDb()
      return withProgress(target, done)
    },
  ],
]
