import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '@/App'
import { Button } from '@/components/ui/button'
import { renderAppAt, resetWorld } from './auth/helpers'

describe('scaffold', () => {
  it('shows the public front page at / to a signed-out visitor', async () => {
    await resetWorld()
    window.history.pushState({}, '', '/')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Land, then build credit.' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })

  it('serves /pricing without a login', async () => {
    await resetWorld()
    renderAppAt('/pricing')
    expect(await screen.findByRole('heading', { level: 1, name: /pricing|plans/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/pricing')
  })

  it('renders a Button primitive', () => {
    render(<Button variant="secondary">Continue</Button>)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
  })
})

describe('route table', () => {
  it('lazy-loads the public verify page without auth', async () => {
    await resetWorld()
    renderAppAt('/verify/some-token')
    // This file runs without the mock backend, so the lookup fails; either of the page's own
    // states proves the route lazy-loaded and rendered without a login.
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /this link is not valid|we could not check this report/i },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
  })

  it('sends anonymous visitors from an app route to /login', async () => {
    await resetWorld()
    renderAppAt('/reports')
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })
})
