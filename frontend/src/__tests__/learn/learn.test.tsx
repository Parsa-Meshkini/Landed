import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, setAccessToken } from '@/lib/api-client'
import i18n from '@/lib/i18n'
import type { LessonDetail, LessonListResponse, QuizResult } from '@/types/models'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)
afterEach(() => vi.restoreAllMocks())

async function signedIn(prepare?: () => Promise<unknown>) {
  await registerAisha(true)
  await prepare?.()
  setAccessToken(null) // reload: the provider restores the session via the mock cookie
}

async function submitApi(slug: string, answers: Record<string, string>) {
  return api.post<QuizResult>(`/lessons/${slug}/quiz`, { answers })
}

describe('mock lessons API', () => {
  it('lists 8 lessons in 4 modules and never leaks answers', async () => {
    await registerAisha(true)
    const list = await api.get<LessonListResponse>('/lessons')
    expect(list.total).toBe(8)
    expect(list.completed).toBe(0)
    expect(list.modules.map((m) => m.module)).toEqual([1, 2, 3, 4])
    const detail = await api.get<LessonDetail>('/lessons/credit-scores-101')
    expect(detail.quiz).toHaveLength(3)
    expect(JSON.stringify(detail)).not.toMatch(/"answer"|correct_option|explanation/)
  })

  it('grades like the real service: pass at 2 of 3, keeps best score', async () => {
    await registerAisha(true)
    const fail = await submitApi('credit-scores-101', { q1: 'a', q2: 'b', q3: 'c' })
    expect(fail).toMatchObject({ score: 1, total: 3, passed: false, best_score: 1, completed: false })
    const pass = await submitApi('credit-scores-101', { q1: 'b', q2: 'a', q3: 'a' })
    expect(pass).toMatchObject({ score: 2, passed: true, best_score: 2, completed: true })
    const worse = await submitApi('credit-scores-101', { q1: 'a', q2: 'b', q3: 'a' })
    expect(worse).toMatchObject({ score: 0, passed: false, best_score: 2, completed: true })
    expect(worse.results[0]).toMatchObject({ question_id: 'q1', selected: 'a', correct_option: 'b', correct: false })
    const list = await api.get<LessonListResponse>('/lessons')
    expect(list.completed).toBe(1)
  })

  it('returns 404 LESSON_NOT_FOUND and 422 INVALID_QUIZ_ANSWERS', async () => {
    await registerAisha(true)
    await expect(api.get('/lessons/nope')).rejects.toMatchObject({ status: 404, code: 'LESSON_NOT_FOUND' })
    await expect(submitApi('credit-scores-101', { q9: 'a' })).rejects.toMatchObject({
      status: 422,
      code: 'INVALID_QUIZ_ANSWERS',
    })
  })
})

describe('Learn hub', () => {
  it('shows progress, four modules and a continue link to the first lesson', async () => {
    await signedIn()
    renderAppAt('/learn')
    expect(await screen.findByRole('heading', { level: 1, name: 'Learn' })).toBeInTheDocument()
    expect(await screen.findByText('0 of 8 lessons complete')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).filter((h) => h.id.startsWith('learn-module'))).toHaveLength(4)
    // 8 backend lessons + 1 guided lesson (sin-and-cra-basics) from the drop-in pack
    expect(screen.getAllByText('Not started').length).toBe(9)
    const cta = screen.getByRole('link', { name: /Open lesson:\s*Canadian Credit Scores 101/ })
    expect(cta).toHaveAttribute('href', '/learn/credit-scores-101')
    expect(screen.getByText('Start with your first lesson')).toBeInTheDocument()
  })

  it('renders right-to-left in Farsi', async () => {
    await signedIn()
    renderAppAt('/learn')
    await screen.findByText('0 of 8 lessons complete')
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(await screen.findByRole('heading', { level: 1, name: 'یادگیری' })).toBeInTheDocument()
  })
})

describe('Lesson detail and quiz', () => {
  it('renders the lesson, keeps Submit disabled until all answered, then grades and links onward', async () => {
    await signedIn()
    const user = userEvent.setup()
    renderAppAt('/learn/credit-scores-101')
    expect(await screen.findByRole('heading', { level: 1, name: 'Canadian Credit Scores 101' })).toBeInTheDocument()
    expect(screen.getByText(/Canadian credit scores range from 300 to 900/)).toBeInTheDocument()

    const submit = screen.getByRole('button', { name: 'Submit answers' })
    expect(submit).toBeDisabled()
    const groups = screen.getAllByRole('group')
    expect(groups).toHaveLength(3)
    await user.click(within(groups[0]).getByRole('radio', { name: '300–900' }))
    await user.click(within(groups[1]).getByRole('radio', { name: 'Payment history' }))
    expect(submit).toBeDisabled()
    await user.click(within(groups[2]).getByRole('radio', { name: 'Over 90%' })) // wrong
    expect(submit).toBeEnabled()
    await user.click(submit)

    expect(await screen.findByText('You passed')).toBeInTheDocument()
    expect(screen.getByText(/You scored 2 of 3\./)).toBeInTheDocument()
    expect(screen.getByText(/Best score: 2 of 3\./)).toBeInTheDocument()
    expect(screen.getAllByText('Correct')).toHaveLength(2)
    expect(screen.getByText('Not quite')).toBeInTheDocument()
    expect(screen.getByText('Your answer: Over 90%')).toBeInTheDocument()
    expect(screen.getByText('Correct answer: Under 30%')).toBeInTheDocument()
    expect(screen.getByText(/Keeping balances under 30%/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Next lesson: Credit Utilization/ })).toHaveAttribute(
      'href',
      '/learn/credit-utilization',
    )
    // server state updated
    const list = await api.get<LessonListResponse>('/lessons')
    expect(list.completed).toBe(1)
  })

  it('offers a retry after a failed attempt and updates the hub', async () => {
    await signedIn()
    const user = userEvent.setup()
    renderAppAt('/learn/credit-utilization')
    await screen.findByRole('heading', { level: 1 })
    for (const group of screen.getAllByRole('group')) {
      await user.click(within(group).getAllByRole('radio')[2]) // c, c, c: answers are a, b, b, so 0 correct
    }
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    expect(await screen.findByText(/Not yet/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('button', { name: 'Submit answers' })).toBeDisabled()
    expect(screen.queryAllByRole('radio', { checked: true })).toHaveLength(0)
  })

  it('shows a not-found state for an unknown lesson', async () => {
    await signedIn()
    renderAppAt('/learn/not-a-lesson')
    expect(await screen.findByRole('heading', { name: 'Lesson not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All lessons' })).toHaveAttribute('href', '/learn')
  })

  it('renders the quiz right-to-left in Farsi', async () => {
    await signedIn()
    renderAppAt('/learn/credit-scores-101')
    await screen.findByRole('button', { name: 'Submit answers' })
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(await screen.findByRole('button', { name: 'ثبت پاسخ‌ها' })).toBeDisabled()
  })

  it('writes the quiz score in Persian digits, like the lesson text (#67)', async () => {
    await signedIn()
    const user = userEvent.setup()
    renderAppAt('/learn/credit-scores-101')
    await screen.findByRole('button', { name: 'Submit answers' })
    await act(() => i18n.changeLanguage('fa'))
    for (const group of screen.getAllByRole('group')) {
      await user.click(within(group).getAllByRole('radio')[0])
    }
    await user.click(screen.getByRole('button', { name: 'ثبت پاسخ‌ها' }))
    const score = await screen.findByText(/نمره شما/)
    expect(score.textContent).toMatch(/نمره شما [۰-۳] از ۳ است/)
    expect(score.textContent).not.toMatch(/[0-9]/)
  })

  it.each(['/learn/credit-scores-101', '/learn/guide/sin-and-cra-basics'])(
    'shares the summary of %s on WhatsApp with my sign-up link (#101)',
    async (path) => {
      const { user: me } = await registerAisha(true)
      setAccessToken(null)
      renderAppAt(path)
      const title = (await screen.findByRole('heading', { level: 1 })).textContent as string
      const href = screen.getByRole('link', { name: /Share on WhatsApp/ }).getAttribute('href') as string
      const text = new URL(href).searchParams.get('text') as string
      expect(text.startsWith(`${title}\n`)).toBe(true)
      expect(text).toContain(`${window.location.origin}/signup?ref=${me.referral_code}`)
    },
  )

  it('shares the lesson in the language on screen', async () => {
    await signedIn()
    renderAppAt('/learn/credit-scores-101')
    await screen.findByRole('link', { name: /Share on WhatsApp/ })
    await act(() => i18n.changeLanguage('fa'))
    const href = document.querySelector<HTMLAnchorElement>('a[href^="https://wa.me/"]')?.href as string
    expect(new URL(href).searchParams.get('text')).toContain(i18n.t('lesson.credit-scores-101.summary'))
  })
})
