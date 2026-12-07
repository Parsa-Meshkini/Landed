import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Link, useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ScrollToTop } from '@/components/layout/ScrollToTop'

function Harness() {
  const navigate = useNavigate()
  return (
    <>
      <ScrollToTop />
      <Link to="/learn">Learn</Link>
      <Link to="/learn#top-of-lessons">Anchor</Link>
      <button onClick={() => void navigate(-1)}>Back</button>
    </>
  )
}

describe('ScrollToTop (#35)', () => {
  const scrollTo = vi.fn()
  beforeEach(() => {
    scrollTo.mockClear()
    vi.stubGlobal('scrollTo', scrollTo)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('scrolls to the top on forward navigation but not on first load, back/forward or #hash links', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/budget', '/budget']} initialIndex={0}>
        <Harness />
      </MemoryRouter>,
    )
    expect(scrollTo).not.toHaveBeenCalled() // first load

    await user.click(screen.getByRole('link', { name: 'Learn' }))
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(scrollTo).toHaveBeenCalledTimes(1) // POP: the browser restores the old position

    await user.click(screen.getByRole('link', { name: 'Anchor' }))
    expect(scrollTo).toHaveBeenCalledTimes(1) // #hash: left to the browser
  })
})
