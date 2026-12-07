import { act, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/lib/i18n'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)

describe('shell labels and brand in another locale', () => {
  it('translates the sidebar toggle and plan badge labels, and keeps the wordmark left-to-right (#36, #37)', async () => {
    await registerAisha(true)
    renderAppAt('/dashboard')
    await act(() => i18n.changeLanguage('fa'))

    expect(await screen.findByRole('button', { name: 'بستن نوار کناری' })).toHaveAttribute('title', 'بستن نوار کناری')
    expect(screen.queryByRole('button', { name: 'Collapse sidebar' })).not.toBeInTheDocument()
    expect(document.querySelector('a[title="مدیریت اشتراک یا استفاده از کمپوس پس"]')).toBeInTheDocument()
    expect(document.querySelector('[title="Manage plan or redeem Campus Pass"]')).not.toBeInTheDocument()

    expect(document.documentElement.dir).toBe('rtl')
    const marks = Array.from(document.querySelectorAll('aside .font-display, header .font-display')).filter((el) => el.textContent === 'Landed.')
    expect(marks.length).toBeGreaterThan(0)
    for (const mark of marks) expect(mark).toHaveAttribute('dir', 'ltr')
  })
})
