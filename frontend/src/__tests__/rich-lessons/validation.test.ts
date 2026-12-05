import { describe, expect, it } from 'vitest'
import { loadRichLessons, parseBody, validateRichLesson, violatesSinRule } from '@/lib/rich-lessons'
import valid from '@/data/lessons/sin-and-cra-basics.json'

const files = import.meta.glob<unknown>('../../data/lessons/*.json', { eager: true, import: 'default' })

describe('every lesson file in src/data/lessons', () => {
  it.each(Object.entries(files))('%s is valid', (path, raw) => {
    const slug = path.split('/').at(-1)!.replace('.json', '')
    const problems = validateRichLesson(raw, slug)
    expect(problems, `${slug}.json has problems:\n- ${problems.join('\n- ')}`).toEqual([])
  })
})

const clone = () => structuredClone(valid) as Record<string, any>
const bad = (mutate: (l: Record<string, any>) => void) => {
  const l = clone()
  mutate(l)
  return validateRichLesson(l, 'sin-and-cra-basics')
}

describe('validateRichLesson', () => {
  it('accepts a valid lesson', () => expect(validateRichLesson(valid, 'sin-and-cra-basics')).toEqual([]))
  it('rejects non-objects', () => expect(validateRichLesson('x')).toHaveLength(1))
  it('requires kebab-case slug equal to the file name', () => {
    expect(bad((l) => (l.slug = 'Bad Slug'))[0]).toMatch(/kebab-case/)
    expect(validateRichLesson(valid, 'other-name').join()).toMatch(/must equal the file name "other-name.json"/)
  })
  it('requires title, summary and readMinutes 1-60', () => {
    expect(bad((l) => (l.title = ' ')).join()).toMatch(/title/)
    expect(bad((l) => (l.summary = ''))[0]).toMatch(/summary/)
    expect(bad((l) => (l.readMinutes = 0))[0]).toMatch(/readMinutes/)
    expect(bad((l) => (l.readMinutes = 61))[0]).toMatch(/readMinutes/)
  })
  it('requires 3 to 12 sections with heading, body and doThis', () => {
    expect(bad((l) => (l.sections = l.sections.slice(0, 2)))[0]).toMatch(/3 to 12 sections/)
    expect(bad((l) => (l.sections[0].doThis = ''))[0]).toMatch(/sections\[0\]\.doThis/)
  })
  it('requires exactly 5 quiz questions', () => {
    expect(bad((l) => l.quiz.pop())[0]).toMatch(/exactly 5 questions/)
  })
  it('requires exactly 4 non-empty options', () => {
    expect(bad((l) => l.quiz[1].options.pop())[0]).toMatch(/quiz\[1\]\.options must be exactly 4/)
    expect(bad((l) => (l.quiz[2].options[0] = ''))[0]).toMatch(/quiz\[2\]\.options/)
  })
  it('requires correctIndex to be an integer 0-3', () => {
    expect(bad((l) => (l.quiz[0].correctIndex = 4))[0]).toMatch(/correctIndex/)
    expect(bad((l) => (l.quiz[0].correctIndex = 1.5))[0]).toMatch(/correctIndex/)
    expect(bad((l) => (l.quiz[0].correctIndex = '1'))[0]).toMatch(/correctIndex/)
  })
  it('requires an explanation', () => expect(bad((l) => (l.quiz[3].explanation = ''))[0]).toMatch(/explanation/))
  it('requires https sources with YYYY-MM-DD dates', () => {
    expect(bad((l) => (l.sources = []))[0]).toMatch(/at least 1 source/)
    expect(bad((l) => (l.sources[0].url = 'http://x.example.com/a'))[0]).toMatch(/https/)
    expect(bad((l) => (l.sources[0].lastVerified = 'Dec 4'))[0]).toMatch(/YYYY-MM-DD/)
  })
  it('requires mistakes, key terms, example and footer', () => {
    expect(bad((l) => (l.mistakes = []))[0]).toMatch(/mistakes/)
    expect(bad((l) => (l.keyTerms[0].definition = ''))[0]).toMatch(/keyTerms\[0\]/)
    expect(bad((l) => delete l.example.label)[0]).toMatch(/example/)
    expect(bad((l) => (l.footer = ''))[0]).toMatch(/footer/)
  })
  it('flags text that asks the reader to give their SIN to Landed', () => {
    expect(bad((l) => (l.sections[0].doThis = 'Enter your SIN in Landed to continue.'))[0]).toMatch(/Safety/)
    expect(bad((l) => (l.quiz[0].options[0] = 'Upload your Social Insurance Number to Landed'))[0]).toMatch(/Safety/)
  })
})

describe('violatesSinRule', () => {
  it('allows negated and non-Landed sentences', () => {
    expect(violatesSinRule('Landed will never ask you to share your SIN.')).toBe(false)
    expect(violatesSinRule('Enter your SIN on the CRA sign-up form.')).toBe(false)
    expect(violatesSinRule('Landed explains what a SIN is.')).toBe(false)
  })
  it('flags an instruction in Landed context', () => {
    expect(violatesSinRule('Type your SIN into Landed.')).toBe(true)
    expect(violatesSinRule('Please email Landed your social insurance number.')).toBe(true)
  })
})

describe('loadRichLessons', () => {
  it('skips invalid lessons and warns, keeps valid ones', () => {
    const warnings: string[] = []
    const broken = { ...clone(), slug: 'broken', quiz: [] }
    const out = loadRichLessons(
      { '../data/lessons/sin-and-cra-basics.json': valid, '../data/lessons/broken.json': broken },
      (m) => warnings.push(m),
    )
    expect(out.map((l) => l.slug)).toEqual(['sin-and-cra-basics'])
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatch(/broken\.json.*5 questions/)
  })
})

describe('parseBody', () => {
  it('splits paragraphs and groups Step lines', () => {
    expect(parseBody('One.\n\nTwo.\n\nStep 1: A\nStep 2: B')).toEqual([
      { type: 'p', text: 'One.' },
      { type: 'p', text: 'Two.' },
      { type: 'steps', items: ['A', 'B'] },
    ])
  })
})
