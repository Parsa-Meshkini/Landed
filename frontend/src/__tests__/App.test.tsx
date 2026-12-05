import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '@/App'
import { Button } from '@/components/ui/button'
import { renderAppAt, resetWorld } from './auth/helpers'

describe('scaffold', () => {
  it('opens the app at / and sends a signed-out visitor to sign-in, not a sales page', async () => {
    await resetWorld()
    window.history.pushState({}, '', '/')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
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
    expect(await screen.findByRole('heading', { level: 1, name: 'This link is not valid' })).toBeInTheDocument()
  })

  it('sends anonymous visitors from an app route to /login', async () => {
    await resetWorld()
    renderAppAt('/reports')
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })
})
