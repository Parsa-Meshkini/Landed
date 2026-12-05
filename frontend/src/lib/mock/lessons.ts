/**
 * Owned by P-2.2 (lessons and quizzes). Minimal contract-faithful GET /lessons so the dashboard
 * renders; P-2.2 adds /lessons/{slug}, the quiz endpoints and persisted progress. Content keys
 * come from `locales/en/content.json` (`lesson.<slug>.title|summary|content`, `lessons.module.N.title`).
 */
import type { LessonListResponse, LessonModule } from '@/types/models'
import { currentUser, type MockRoute } from './db'

const MODULES: Array<[module: number, lessons: Array<[slug: string, readMinutes: number]>]> = [
  [1, [['credit-scores-101', 3], ['credit-utilization', 3]]],
  [2, [['chequing-vs-savings', 3], ['tfsa-rrsp-fhsa', 4]]],
  [3, [['sin-and-cra-basics', 3], ['filing-your-first-return', 4]]],
  [4, [['renting-in-ontario', 4], ['avoiding-rental-scams', 3]]],
]

export function buildLessonList(): LessonListResponse {
  const modules: LessonModule[] = MODULES.map(([module, lessons]) => ({
    module,
    title_key: `lessons.module.${module}.title`,
    lessons: lessons.map(([slug, read_minutes], index) => ({
      id: `00000000-0000-4000-9000-${String(module * 100 + index + 1).padStart(12, '0')}`,
      slug,
      module,
      sort_order: module * 10 + index + 1,
      read_minutes,
      title_key: `lesson.${slug}.title`,
      summary_key: `lesson.${slug}.summary`,
      completed: false,
      quiz_score: null,
    })),
  }))
  return { total: modules.reduce((n, m) => n + m.lessons.length, 0), completed: 0, modules }
}

export const routes: MockRoute[] = [['GET', /^\/lessons$/, () => (currentUser(), buildLessonList())]]
