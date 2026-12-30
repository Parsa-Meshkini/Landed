import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RichLessonPage } from '@/pages/app/RichLessonPage'
import { GuidedLessons } from '@/components/rich-lessons/GuidedLessons'
import { ChecklistItemRow } from '@/components/checklist/ChecklistItemRow'
import { AuthContext, type AuthContextValue } from '@/lib/auth-context'
import type { ChecklistItem } from '@/types/models'
import i18n from '@/lib/i18n'
import { RICH_PROGRESS_KEY } from '@/hooks/useRichLessonProgress'
import lesson from '@/data/lessons/sin-and-cra-basics.json'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

const SLUG = 'sin-and-cra-basics'

function renderPage(path = `/learn/guide/${SLUG}`) {
  return render(
    <AuthContext.Provider value={{ user: null } as AuthContextValue}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/learn/guide/:slug" element={<RichLessonPage />} />
          <Route path="/learn" element={<GuidedLessons />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

beforeEach(async () => {
  localStorage.clear()
  await act(() => i18n.changeLanguage('en'))
})

/** Picks the right (or deliberately wrong) option for every question. */
async function answerAll(user: ReturnType<typeof userEvent.setup>, right: boolean[]) {
  const groups = screen.getAllByRole('group').filter((g) => g.tagName === 'FIELDSET')
  expect(groups).toHaveLength(5)
  for (let i = 0; i < 5; i++) {
    const q = lesson.quiz[i]
    const idx = right[i] ? q.correctIndex : (q.correctIndex + 1) % 4
    await user.click(within(groups[i]).getByLabelText(q.options[idx]))
  }
}

describe('RichLessonPage', () => {
  it('shows a not-found state for an unknown slug', () => {
    renderPage('/learn/guide/nope')
    expect(screen.getByRole('heading', { name: 'Lesson not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to Learn/ })).toHaveAttribute('href', '/learn')
  })

  it('renders header, first section and the do-this callout', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: lesson.title })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: lesson.sections[0].heading })).toBeInTheDocument()
    expect(screen.getByText('Do this')).toBeInTheDocument()
    expect(screen.getByText(lesson.sections[0].doThis)).toBeInTheDocument()
    expect(screen.getByText('Sources have not yet been verified by Landed. Check the official site before you act.')).toBeInTheDocument()
    expect(screen.queryByText(/enter your sin/i)).not.toBeInTheDocument()
  })

  it('navigation updates the section list (current + seen) and persists seen', async () => {
    const user = userEvent.setup()
    renderPage()
    const nav = screen.getByRole('navigation', { name: 'Lesson sections' })
    const first = within(nav).getByRole('button', { name: new RegExp(lesson.sections[0].heading.slice(0, 12)) })
    expect(first).toHaveAttribute('aria-current', 'step')
    await user.click(screen.getByRole('button', { name: /Next/ }))
    expect(screen.getByRole('heading', { level: 2, name: lesson.sections[1].heading })).toBeInTheDocument()
    expect(screen.getByText(`Section 2 of ${lesson.sections.length}`)).toBeInTheDocument()
    expect(first).not.toHaveAttribute('aria-current')
    expect(within(first).getByText('seen')).toBeInTheDocument()
    await user.click(within(nav).getAllByRole('button')[4])
    expect(screen.getByRole('heading', { level: 2, name: lesson.sections[4].heading })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(RICH_PROGRESS_KEY)!)[SLUG].sectionsSeen).toEqual([0, 1, 4])
    await user.click(screen.getByRole('button', { name: /Previous/ }))
    expect(screen.getByRole('heading', { level: 2, name: lesson.sections[3].heading })).toBeInTheDocument()
  })

  it('keeps Submit disabled until all five are answered, then grades a failing attempt', async () => {
    const user = userEvent.setup()
    renderPage()
    const submit = screen.getByRole('button', { name: 'Submit answers' })
    expect(submit).toBeDisabled()
    await answerAll(user, [true, true, true, false, false])
    await user.click(submit)
    expect(screen.getByText('You scored 3 of 5')).toBeInTheDocument()
    expect(screen.getAllByText('Correct')).toHaveLength(3)
    expect(screen.getAllByText('Incorrect')).toHaveLength(2)
    expect(screen.getByText(/Not passed yet/)).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(RICH_PROGRESS_KEY)!)[SLUG]).toMatchObject({ completed: false, bestScore: 3 })
  })

  it('passes with 4 of 5, persists best score, and retry resets', async () => {
    const user = userEvent.setup()
    renderPage()
    await answerAll(user, [true, true, true, true, false])
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    expect(screen.getByText('You scored 4 of 5')).toBeInTheDocument()
    expect(screen.getByText('You passed.')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(RICH_PROGRESS_KEY)!)[SLUG]).toMatchObject({ completed: true, bestScore: 4 })
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('button', { name: 'Submit answers' })).toBeDisabled()
    expect(screen.getByText('Best score 4 of 5')).toBeInTheDocument()
  })

  it('shows completion and best score on the Learn hub list', () => {
    localStorage.setItem(RICH_PROGRESS_KEY, JSON.stringify({ [SLUG]: { sectionsSeen: [0], completed: true, bestScore: 5 } }))
    renderPage('/learn')
    expect(screen.getByText('Guided lessons')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: new RegExp(lesson.title.slice(0, 20)) })).toHaveAttribute('href', `/learn/guide/${SLUG}`)
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText('Best score 5 of 5')).toBeInTheDocument()
  })

  it('renders right-to-left in Farsi', async () => {
    await act(() => i18n.changeLanguage('fa'))
    renderPage()
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('link', { name: /بازگشت به یادگیری/ })).toBeInTheDocument()
    await act(() => i18n.changeLanguage('en'))
    expect(document.documentElement.dir).toBe('ltr')
  })
})

describe('locales', () => {
  it('have identical richLesson keys in all six languages', async () => {
    const en = (await import('@/locales/en/richLessons.json')).default.richLesson
    for (const l of ['fa', 'fr', 'zh', 'hi', 'es']) {
      const other = (await import(`../../locales/${l}/richLessons.json`)).default.richLesson
      expect(Object.keys(other)).toEqual(Object.keys(en))
    }
  })
})

describe('app wiring', () => {
  it('routes /learn/guide/:slug inside the app shell and lists guided lessons on /learn', async () => {
    await resetWorld()
    await registerAisha(true)
    const { unmount } = renderAppAt('/learn')
    expect(await screen.findByText('Guided lessons')).toBeInTheDocument()
    unmount()
    renderAppAt(`/learn/guide/${SLUG}`)
    expect(await screen.findByRole('heading', { level: 1, name: lesson.title })).toBeInTheDocument()
  })

  it.each([
    ['apply-for-sin', `/learn/guide/${SLUG}`],
    ['register-cra-my-account', `/learn/guide/${SLUG}`],
    ['open-bank-account', '/learn/banking-basics'],
  ])('checklist step %s links its lesson to %s', (slug, href) => {
    const item = {
      id: 1, slug, title_key: 'x', desc_key: 'y', why_order_key: null, est_minutes: 5,
      linked_lesson_slug: slug === 'open-bank-account' ? 'banking-basics' : 'old-lesson', completed: false,
    } as unknown as ChecklistItem
    render(
      <MemoryRouter>
        <ul>
          <ChecklistItemRow item={item} onToggle={() => {}} />
        </ul>
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Read the lesson' })).toHaveAttribute('href', href)
  })
})
