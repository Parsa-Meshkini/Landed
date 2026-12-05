import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '@/App'
import { Button } from '@/components/ui/button'
import { renderAppAt, resetWorld } from './auth/helpers'

describe('scaffold', () => {
  it('renders the home route inside router and query providers', async () => {
    window.history.pushState({}, '', '/')
    render(<App />)
    expect(await screen.findByRole('heading', { name: /land, then build credit/i })).toBeInTheDocument()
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
    expect(await screen.findByRole('heading', { level: 1, name: 'Landed' })).toBeInTheDocument()
  })

  it('sends anonymous visitors from an app route to /login', async () => {
    await resetWorld()
    renderAppAt('/reports')
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })
})
