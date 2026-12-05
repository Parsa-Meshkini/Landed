/**
 * Owned by P-2.2 (lessons and quizzes). Mirrors backend `lessons_service` and `seed_data.LESSONS`:
 * grading, pass mark (ceil(2/3 of total)), best-score tracking and `LESSON_NOT_FOUND` /
 * `INVALID_QUIZ_ANSWERS` errors. The answer key lives only in this module; it never goes to the
 * client until a quiz is graded. Content keys come from `locales/en/content.json`.
 */
import type {
  LessonDetail,
  LessonListResponse,
  LessonModule,
  LessonSummary,
  QuizQuestion,
  QuizResult,
} from '@/types/models'
import { currentRecord, currentUser, fail, featureState, saveDb, type MockRoute } from './db'

interface SeedLesson {
  slug: string
  module: number
  readMinutes: number
  /** Correct option id for q1..q3 (options are always a, b, c). */
  answers: [string, string, string]
}

const SEED: SeedLesson[] = [
  { slug: 'credit-scores-101', module: 1, readMinutes: 3, answers: ['b', 'a', 'c'] },
  { slug: 'credit-utilization', module: 1, readMinutes: 2, answers: ['a', 'b', 'b'] },
  { slug: 'chequing-vs-savings', module: 2, readMinutes: 3, answers: ['a', 'b', 'a'] },
  { slug: 'tfsa-rrsp-fhsa', module: 2, readMinutes: 3, answers: ['a', 'a', 'b'] },
  { slug: 'sin-and-cra-basics', module: 3, readMinutes: 3, answers: ['b', 'a', 'b'] },
  { slug: 'filing-your-first-return', module: 3, readMinutes: 3, answers: ['a', 'b', 'b'] },
  { slug: 'renting-in-ontario', module: 4, readMinutes: 3, answers: ['b', 'b', 'a'] },
  { slug: 'avoiding-rental-scams', module: 4, readMinutes: 2, answers: ['b', 'b', 'b'] },
]

const MODULES = [1, 2, 3, 4]
const OPTION_IDS = ['a', 'b', 'c']

interface ProgressRow {
  completed: boolean
  quiz_score: number | null
  completed_at: string | null
}

/** Per-user progress: user id -> lesson slug -> row. */
function progressFor(userId: string): Record<string, ProgressRow> {
  const all = featureState<Record<string, Record<string, ProgressRow>>>('lessons', () => ({}))
  return (all[userId] ??= {})
}

function questionIds(): string[] {
  return ['q1', 'q2', 'q3']
}

export function passMark(total: number): number {
  return Math.ceil((total * 2) / 3)
}

function summary(seed: SeedLesson, index: number, row: ProgressRow | undefined): LessonSummary {
  return {
    id: `00000000-0000-4000-9000-${String(seed.module * 100 + index + 1).padStart(12, '0')}`,
    slug: seed.slug,
    module: seed.module,
    sort_order: seed.module * 100 + index + 1,
    read_minutes: seed.readMinutes,
    title_key: `lesson.${seed.slug}.title`,
    summary_key: `lesson.${seed.slug}.summary`,
    completed: row?.completed ?? false,
    quiz_score: row?.quiz_score ?? null,
  }
}

function indexInModule(seed: SeedLesson): number {
  return SEED.filter((s) => s.module === seed.module).indexOf(seed)
}

export function buildLessonList(userId?: string): LessonListResponse {
  const progress = userId ? progressFor(userId) : {}
  const modules: LessonModule[] = MODULES.map((module) => ({
    module,
    title_key: `lessons.module.${module}.title`,
    lessons: SEED.filter((s) => s.module === module).map((s, i) => summary(s, i, progress[s.slug])),
  }))
  const all = modules.flatMap((m) => m.lessons)
  return { total: all.length, completed: all.filter((l) => l.completed).length, modules }
}

function findSeed(slug: string): SeedLesson {
  const seed = SEED.find((s) => s.slug === slug)
  if (!seed) fail(404, 'LESSON_NOT_FOUND', 'Lesson not found')
  return seed
}

function publicQuiz(slug: string): QuizQuestion[] {
  return questionIds().map((id) => ({
    id,
    prompt_key: `lesson.${slug}.quiz.${id}.prompt`,
    options: OPTION_IDS.map((o) => ({ id: o, label_key: `lesson.${slug}.quiz.${id}.opt.${o}` })),
  }))
}

function getLesson(slug: string): LessonDetail {
  const record = currentRecord()
  const seed = findSeed(slug)
  const row = progressFor(record.user.id)[slug]
  return {
    ...summary(seed, indexInModule(seed), row),
    content_key: `lesson.${slug}.content`,
    completed_at: row?.completed_at ?? null,
    quiz: publicQuiz(slug),
  }
}

function submitQuiz(slug: string, body: unknown): QuizResult {
  const record = currentRecord()
  const seed = findSeed(slug)
  const answers = ((body as { answers?: Record<string, string> } | null)?.answers ?? {}) as Record<string, string>
  const ids = questionIds()
  const unknown = Object.keys(answers).filter((k) => !ids.includes(k)).sort()
  if (unknown.length) fail(422, 'INVALID_QUIZ_ANSWERS', `Unknown question id(s): ${unknown.join(', ')}`)

  const results = ids.map((id, i) => {
    const selected = answers[id] ?? null
    const correct_option = seed.answers[i]
    return {
      question_id: id,
      selected,
      correct_option,
      correct: selected === correct_option,
      explanation_key: `lesson.${slug}.quiz.${id}.explanation`,
    }
  })
  const score = results.filter((r) => r.correct).length
  const total = results.length
  const passed = total > 0 && score >= passMark(total)

  const progress = progressFor(record.user.id)
  const row = (progress[slug] ??= { completed: false, quiz_score: null, completed_at: null })
  if (row.quiz_score === null || score > row.quiz_score) row.quiz_score = score
  if (passed && !row.completed) {
    row.completed = true
    row.completed_at = row.completed_at ?? new Date().toISOString()
  }
  saveDb()
  return { score, total, passed, best_score: row.quiz_score, completed: row.completed, results }
}

export const routes: MockRoute[] = [
  ['GET', /^\/lessons$/, () => buildLessonList(currentUser().id)],
  ['GET', /^\/lessons\/([^/]+)$/, ({ params }) => getLesson(params[0])],
  ['POST', /^\/lessons\/([^/]+)\/quiz$/, ({ params, body }) => submitQuiz(params[0], body)],
]
