import { screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, setAccessToken } from '@/lib/api-client'
import type { QuizResult } from '@/types/models'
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

describe('hub after progress', () => {
  it('marks a passed lesson complete and moves "continue" on', async () => {
    await signedIn(() => submitApi('credit-scores-101', { q1: 'b', q2: 'a', q3: 'c' }))
    renderAppAt('/learn')
    expect(await screen.findByText('1 of 8 lessons complete')).toBeInTheDocument()
    expect(screen.getByText('Continue where you left off')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open lesson:\s*Credit Utilization/ })).toBeInTheDocument()
    expect(screen.getByText('Best quiz score 3 of 3')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('Completed')).toHaveLength(1))
  })
})
