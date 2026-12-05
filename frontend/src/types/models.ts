/**
 * Hand-written API models, derived from docs/02-ARCHITECTURE.md (sections 3 and 4).
 *
 * INTERIM: once Kiarash exports contracts/openapi.json (K-0.3), run `npm run gen:api-types`
 * and replace these with types from `src/types/api.d.ts`. Field names deliberately match the
 * DB column names in the architecture doc so the swap is mechanical.
 */
import type { Locale } from '@/lib/i18n'

export type Role = 'USER' | 'ADMIN'
export type Tier = 'FREE' | 'PLUS' | 'CAMPUS_PASS'

export type NewcomerStatus =
  | 'international_student'
  | 'permanent_resident'
  | 'work_permit'
  | 'newcomer_family'
  | 'pre_arrival'

export type ArrivalStage = 'before_arrival' | 'week_1' | 'month_1_3' | 'month_3_12' | 'year_1_plus'

export type Milestone = 'PRE_ARRIVAL' | 'WEEK_1' | 'TERM_START' | 'APARTMENT_HUNT' | 'FIRST_TAX'

export type ReadinessTier = 'NO_FILE' | 'THIN_FILE' | 'BUILDING' | 'CREDIT_READY'

export interface ApiErrorBody {
  detail: { code: string; message: string }
}

/* Auth & profile */

export interface User {
  id: string
  email: string
  name: string
  role: Role
  locale: Locale
  newcomer_status: NewcomerStatus | null
  arrival_stage: ArrivalStage | null
  city: string | null
  onboarding_done: boolean
  referral_code: string
  tier: Tier
}

export interface RegisterRequest {
  email: string
  password: string
  name: string
  referral_code?: string
  campus_code?: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface AuthResponse {
  access_token: string
  token_type: 'bearer'
  user: User
}

export interface ProfileUpdate {
  locale?: Locale
  newcomer_status?: NewcomerStatus
  arrival_stage?: ArrivalStage
  city?: string
  onboarding_done?: boolean
  campus_code?: string
  referral_code?: string
}

/* Checklist */

export interface ChecklistItem {
  id: string
  slug: string
  milestone: Milestone
  sort_order: number
  title_key: string
  desc_key: string
  why_order_key: string
  est_minutes: number
  linked_lesson_slug: string | null
  completed: boolean
  completed_at: string | null
}

export interface ChecklistMilestone {
  milestone: Milestone
  items: ChecklistItem[]
  completed: number
  total: number
  percent: number
}

export interface ChecklistResponse {
  milestones: ChecklistMilestone[]
  overall_percent: number
}

/* Lessons */

export interface LessonSummary {
  slug: string
  module: number
  sort_order: number
  read_minutes: number
  title_key: string
  summary_key: string
  completed: boolean
  quiz_score: number | null
}

/* Credit builder */

export interface CreditOverview {
  /** True when the caller is on Free and sees the preview instead of live data. */
  preview: boolean
  readiness_tier: ReadinessTier
  score_range: [number, number] | null
  on_time_streak_months: number
  reported_months: number
}
