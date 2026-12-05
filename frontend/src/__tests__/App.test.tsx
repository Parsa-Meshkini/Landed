import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '@/App'
import { Button } from '@/components/ui/button'

describe('scaffold', () => {
  it('renders the home route inside router and query providers', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /land, then build credit/i })).toBeInTheDocument()
  })

  it('renders a Button primitive', () => {
    render(<Button variant="secondary">Continue</Button>)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
  })
})
