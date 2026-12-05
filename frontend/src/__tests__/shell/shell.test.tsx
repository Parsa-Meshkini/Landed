import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '@/components/layout/AppShell'
import { AuthContext, type AuthContextValue } from '@/lib/auth-context'
import i18n from '@/lib/i18n'
import { DashboardPage } from '@/pages/app/DashboardPage'
import type { ChecklistResponse, CreditOverview, LessonSummary, Tier, User } from '@/types/models'

const get = vi.fn()
vi.mock('@/lib/api-client', () => ({ api: { get: (...a: unknown[]) => get(...a) } }))

function user(tier: Tier = 'FREE'): User {
  return {
    id: 'u1', email: 'a@b.ca', name: 'Maryam Karimi', role: 'USER', locale: 'en', newcomer_status: null,
    arrival_stage: null, city: null, onboarding_done: true, referral_code: 'X', tier,
  }
}

function checklist(doneSlugs: string[] = []): ChecklistResponse {
  const mk = (slug: string, sort_order: number) => ({
    id: slug, slug, milestone: 'WEEK_1' as const, sort_order, title_key: `checklist.items.${slug}.title`,
    desc_key: '', why_order_key: '', est_minutes: 20, linked_lesson_slug: null,
    completed: doneSlugs.includes(slug), completed_at: null,
  })
  return {
    overall_percent: 50,
    milestones: [{ milestone: 'WEEK_1', items: [mk('apply-sin', 1), mk('open-chequing', 2)], completed: doneSlugs.length, total: 2, percent: 50 }],
  }
}

const lesson = (slug: string, sort_order: number, completed = false): LessonSummary => ({
  slug, module: sort_order, sort_order, read_minutes: 3, title_key: `lessons.${slug}.title`,
  summary_key: '', completed, quiz_score: null,
})

const credit = (over: Partial<CreditOverview> = {}): CreditOverview => ({
  preview: false, readiness_tier: 'THIN_FILE', score_range: null, on_time_streak_months: 4, reported_months: 4, ...over,
})

function mockApi(map: Record<string, unknown>) {
  get.mockImplementation((path: string) => {
    const v = map[path]
    return v instanceof Error ? Promise.reject(v) : Promise.resolve(v)
  })
}

const logout = vi.fn().mockResolvedValue(undefined)

function renderApp(u: User, route = '/dashboard') {
  const auth: AuthContextValue = {
    status: 'authenticated', user: u, logout, login: vi.fn(), register: vi.fn(), updateProfile: vi.fn(),
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="/" element={<p>Home page</p>} />
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/checklist" element={<p>Checklist page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  get.mockReset()
  logout.mockClear()
  mockApi({
    '/checklist': checklist(['apply-sin']),
    '/lessons': [lesson('banking-savings', 2), lesson('credit-scores', 1, true), lesson('first-taxes', 3)],
    '/credit/overview': credit(),
  })
})
afterEach(async () => {
  await act(() => i18n.changeLanguage('en'))
})

describe('shell', () => {
  it('renders nav links to every destination with the active one marked', () => {
    renderApp(user())
    const [sidebar] = screen.getAllByRole('navigation', { name: 'Main navigation' })
    const hrefs = within(sidebar).getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['/dashboard', '/checklist', '/learn', '/credit', '/budget', '/settings'])
    expect(within(sidebar).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(within(sidebar).getByRole('link', { name: 'Checklist' })).not.toHaveAttribute('aria-current')
    const mobile = screen.getAllByRole('navigation', { name: 'Main navigation' })[1]
    expect(within(mobile).getAllByRole('link')).toHaveLength(5)
  })

  it('has a skip link and a main landmark', () => {
    renderApp(user())
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
  })

  it.each([
    ['FREE', 'Free'],
    ['PLUS', 'Plus'],
    ['CAMPUS_PASS', 'Campus Pass'],
  ] as const)('shows the %s plan badge', (tier, label) => {
    renderApp(user(tier))
    expect(screen.getByTestId('plan-badge')).toHaveTextContent(label)
  })

  it('logs out and returns home', async () => {
    renderApp(user())
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(logout).toHaveBeenCalled()
    expect(await screen.findByText('Home page')).toBeInTheDocument()
  })

  it('sets dir=rtl in Farsi', async () => {
    renderApp(user())
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('button', { name: 'خروج از حساب' })).toBeInTheDocument()
  })
})

describe('dashboard', () => {
  it('greets by first name, then shows loading, then data', async () => {
    renderApp(user())
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome, Maryam')
    expect(screen.getAllByRole('status').length).toBe(3)
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    expect(screen.queryAllByRole('status')).toHaveLength(0)
  })

  it('picks the next incomplete checklist item with a humanized fallback title', async () => {
    renderApp(user())
    expect(await screen.findByText('Open chequing')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open checklist/ })).toHaveAttribute('href', '/checklist')
  })

  it('picks the first lesson that is not completed', async () => {
    renderApp(user())
    const link = await screen.findByRole('link', { name: /Start lesson/ })
    expect(link).toHaveAttribute('href', '/learn/banking-savings')
    expect(screen.getByText('3 min read')).toBeInTheDocument()
  })

  it('shows a locked preview with a pricing CTA for Free', async () => {
    mockApi({ '/checklist': checklist(), '/lessons': [], '/credit/overview': credit({ preview: true, readiness_tier: 'NO_FILE' }) })
    renderApp(user('FREE'))
    expect(await screen.findByTestId('credit-preview')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')
    expect(screen.getByText('No lessons are available yet.')).toBeInTheDocument()
  })

  it('shows readiness tier and streak for live data', async () => {
    renderApp(user('PLUS'))
    expect(await screen.findByTestId('credit-live')).toBeInTheDocument()
    expect(screen.getByText('4-month on-time streak')).toBeInTheDocument()
    expect(screen.getAllByText('Thin file').length).toBeGreaterThan(0)
  })

  it('shows a per-block error and recovers on Retry', async () => {
    let fail = true
    get.mockImplementation((path: string) => {
      if (path === '/checklist') return fail ? Promise.reject(new Error('boom')) : Promise.resolve(checklist())
      if (path === '/lessons') return Promise.resolve([lesson('credit-scores', 1)])
      return Promise.resolve(credit())
    })
    renderApp(user('PLUS'))
    const alert = await screen.findByRole('alert')
    expect(await screen.findByRole('link', { name: /Start lesson/ })).toBeInTheDocument()
    fail = false
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getByRole('progressbar')).toBeInTheDocument())
  })
})
