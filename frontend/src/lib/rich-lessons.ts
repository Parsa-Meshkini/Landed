/*
 * Guided ("rich") lessons: drop-in JSON files in src/data/lessons/.
 *
 * PREVIEW APPROACH: these files are bundled into the browser build, so the quiz answers
 * (`correctIndex`) ship to every visitor and the quiz is graded in the browser. That is fine for a
 * preview of unscored practice, but it is not tamper-proof. The real, server-graded lessons keep
 * working untouched; this is an additional source until a backend import exists.
 */

export interface RichSection {
  heading: string
  body: string
  doThis: string
}
export interface RichKeyTerm {
  term: string
  definition: string
  keepEnglish?: boolean
}
export interface RichExample {
  title: string
  label: string
  content: string
}
export interface RichSource {
  title: string
  url: string
  lastVerified: string
}
export interface RichQuizQuestion {
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}
export interface RichLesson {
  slug: string
  title: string
  summary: string
  readMinutes: number
  sections: RichSection[]
  keyTerms: RichKeyTerm[]
  mistakes: string[]
  example: RichExample
  sources: RichSource[]
  quiz: RichQuizQuestion[]
  footer: string
}

/** Quiz length every lesson must have. */
export const QUIZ_LENGTH = 5
/** Correct answers needed to pass (4 of 5). */
export const PASS_SCORE = 4

/** Slugs whose sources the owner has verified. Add a slug here to hide the "not verified" notice. */
export const verifiedLessons: ReadonlySet<string> = new Set<string>()
export const SOURCES_NOTICE =
  'Sources have not yet been verified by Landed. Check the official site before you act.'
export const isSourcesVerified = (slug: string) => verifiedLessons.has(slug)

/** Checklist step slug -> guided lesson slug (overrides the backend "Read the lesson" link). */
export const STEP_TO_RICH_LESSON: Record<string, string> = {
  'apply-for-sin': 'sin-and-cra-basics',
  'register-cra-my-account': 'sin-and-cra-basics',
}

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/*
 * SIN safety heuristic (conservative, English only). A sentence is flagged when it
 *  - mentions Landed,
 *  - mentions a SIN ("SIN", "social insurance number"),
 *  - contains a hand-over verb (enter, type, upload, send, share, email, submit, give, provide, text), and
 *  - has no negation (never, not, don't, no, without).
 * "Landed will never ask for your SIN" passes; "Enter your SIN in Landed" fails. It cannot catch every
 * phrasing, so a human should still read each lesson.
 */
const SIN_RE = /\b(sin|social insurance number)\b/i
const VERB_RE = /\b(enter|type|upload|send|share|email|e-mail|submit|give|provide|text|post|paste)\b/i
const NEGATION_RE = /\b(never|not|don'?t|doesn'?t|won'?t|no|without|cannot|can'?t)\b/i

export function violatesSinRule(text: string): boolean {
  return text
    .split(/(?<=[.!?\n])\s+/)
    .some((s) => /\blanded\b/i.test(s) && SIN_RE.test(s) && VERB_RE.test(s) && !NEGATION_RE.test(s))
}

/** Returns human-readable problems; an empty list means the lesson is valid. */
export function validateRichLesson(raw: unknown, fileSlug?: string): string[] {
  const p: string[] = []
  if (!isObj(raw)) return ['The file must contain a JSON object.']

  if (!nonEmpty(raw.slug) || !KEBAB.test(raw.slug)) p.push('slug must be kebab-case (lowercase letters, digits, hyphens).')
  else if (fileSlug !== undefined && raw.slug !== fileSlug) {
    p.push(`slug "${raw.slug}" must equal the file name "${fileSlug}.json".`)
  }
  if (!nonEmpty(raw.title)) p.push('title must be a non-empty string.')
  if (!nonEmpty(raw.summary)) p.push('summary must be a non-empty string.')
  if (typeof raw.readMinutes !== 'number' || !(raw.readMinutes >= 1 && raw.readMinutes <= 60)) {
    p.push('readMinutes must be a number from 1 to 60.')
  }

  const texts: string[] = []
  if (!Array.isArray(raw.sections) || raw.sections.length < 3 || raw.sections.length > 12) {
    p.push('sections must be an array of 3 to 12 sections.')
  } else {
    raw.sections.forEach((s, i) => {
      const n = `sections[${i}]`
      if (!isObj(s)) return void p.push(`${n} must be an object.`)
      for (const k of ['heading', 'body', 'doThis'] as const) {
        if (!nonEmpty(s[k])) p.push(`${n}.${k} must be a non-empty string.`)
        else texts.push(s[k])
      }
    })
  }

  if (!Array.isArray(raw.quiz) || raw.quiz.length !== QUIZ_LENGTH) {
    p.push(`quiz must have exactly ${QUIZ_LENGTH} questions.`)
  } else {
    raw.quiz.forEach((q, i) => {
      const n = `quiz[${i}]`
      if (!isObj(q)) return void p.push(`${n} must be an object.`)
      if (!nonEmpty(q.prompt)) p.push(`${n}.prompt must be a non-empty string.`)
      else texts.push(q.prompt)
      if (!Array.isArray(q.options) || q.options.length !== 4 || !q.options.every(nonEmpty)) {
        p.push(`${n}.options must be exactly 4 non-empty strings.`)
      } else texts.push(...(q.options as string[]))
      if (!Number.isInteger(q.correctIndex) || (q.correctIndex as number) < 0 || (q.correctIndex as number) > 3) {
        p.push(`${n}.correctIndex must be an integer from 0 to 3.`)
      }
      if (!nonEmpty(q.explanation)) p.push(`${n}.explanation must be a non-empty string.`)
      else texts.push(q.explanation)
    })
  }

  if (!Array.isArray(raw.sources) || raw.sources.length < 1) p.push('sources must list at least 1 source.')
  else {
    raw.sources.forEach((s, i) => {
      const n = `sources[${i}]`
      if (!isObj(s)) return void p.push(`${n} must be an object.`)
      if (!nonEmpty(s.title)) p.push(`${n}.title must be a non-empty string.`)
      if (!nonEmpty(s.url) || !s.url.startsWith('https://') || s.url.length < 12) {
        p.push(`${n}.url must be an https:// URL.`)
      }
      if (!nonEmpty(s.lastVerified) || !DATE.test(s.lastVerified) || Number.isNaN(Date.parse(s.lastVerified))) {
        p.push(`${n}.lastVerified must be a date like 2026-12-04 (YYYY-MM-DD).`)
      }
    })
  }

  if (!Array.isArray(raw.mistakes) || raw.mistakes.length < 1 || !raw.mistakes.every(nonEmpty)) {
    p.push('mistakes must be a non-empty array of non-empty strings.')
  }
  if (!Array.isArray(raw.keyTerms)) p.push('keyTerms must be an array.')
  else {
    raw.keyTerms.forEach((k, i) => {
      if (!isObj(k) || !nonEmpty(k.term) || !nonEmpty(k.definition)) {
        p.push(`keyTerms[${i}] needs a non-empty term and definition.`)
      }
    })
  }
  if (!isObj(raw.example) || !nonEmpty(raw.example.title) || !nonEmpty(raw.example.label) || !nonEmpty(raw.example.content)) {
    p.push('example needs a non-empty title, label and content.')
  }
  if (!nonEmpty(raw.footer)) p.push('footer must be a non-empty string.')

  if (texts.some(violatesSinRule)) {
    p.push('Safety: a section or quiz text appears to tell the reader to give their SIN to Landed. Landed never collects a SIN.')
  }
  return p
}

const modules = import.meta.glob<unknown>('../data/lessons/*.json', { eager: true, import: 'default' })

/** Validates every module; invalid lessons are skipped (with a dev warning) so a bad drop-in never crashes the app. */
export function loadRichLessons(files: Record<string, unknown>, warn: (msg: string) => void = () => {}): RichLesson[] {
  const out: RichLesson[] = []
  for (const [path, raw] of Object.entries(files)) {
    const fileSlug = path.split('/').at(-1)?.replace(/\.json$/, '')
    const problems = validateRichLesson(raw, fileSlug)
    if (problems.length > 0) warn(`Skipped lesson ${fileSlug}.json: ${problems.join(' | ')}`)
    else out.push(raw as RichLesson)
  }
  return out.sort((a, b) => a.title.localeCompare(b.title))
}

export const richLessons: RichLesson[] = loadRichLessons(modules, (m) => {
  if (import.meta.env.DEV) console.warn(m)
})

export const getRichLesson = (slug: string | undefined): RichLesson | undefined =>
  richLessons.find((l) => l.slug === slug)

/** Splits a section body on blank lines into paragraphs; "Step N:" lines group into ordered steps. */
export type BodyBlock = { type: 'p'; text: string } | { type: 'steps'; items: string[] }
export function parseBody(body: string): BodyBlock[] {
  const blocks: BodyBlock[] = []
  for (const para of body.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)) {
    const lines = para.split('\n').map((l) => l.trim()).filter(Boolean)
    const stepRe = /^Step\s+\d+\s*[:.]\s*/i
    if (lines.length > 0 && lines.every((l) => stepRe.test(l))) {
      blocks.push({ type: 'steps', items: lines.map((l) => l.replace(stepRe, '')) })
    } else {
      for (const l of lines) {
        if (stepRe.test(l)) {
          const last = blocks.at(-1)
          const text = l.replace(stepRe, '')
          if (last?.type === 'steps') last.items.push(text)
          else blocks.push({ type: 'steps', items: [text] })
        } else blocks.push({ type: 'p', text: l })
      }
    }
  }
  return blocks
}
