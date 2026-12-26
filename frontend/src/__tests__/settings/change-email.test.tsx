import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setAccessToken } from '@/lib/api-client'
import { registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)

async function submitChange(email: string, password: string) {
  const user = userEvent.setup()
  await registerAisha(true)
  setAccessToken(null)
  renderAppAt('/settings')
  await user.type(await screen.findByLabelText('New email'), email)
  await user.type(screen.getByLabelText('Your password'), password)
  await user.click(screen.getByRole('button', { name: 'Send confirmation link' }))
}

describe('change email form', () => {
  it('asks the new address to confirm', async () => {
    await submitChange('new@york.ca', 'correct-horse')
    expect(await screen.findByText(/confirmation link is on its way/)).toBeInTheDocument()
  })

  it('reports a wrong password', async () => {
    await submitChange('new@york.ca', 'wrong-horse')
    expect(await screen.findByText('Your password is incorrect.')).toBeInTheDocument()
  })

  it('refuses the current address', async () => {
    await submitChange('Aisha@york.ca', 'correct-horse')
    expect(await screen.findByText('That is already your email.')).toBeInTheDocument()
  })
})

describe('confirm email page', () => {
  it('confirms only on click and removes the token from the URL', async () => {
    const user = userEvent.setup()
    renderAppAt(`/confirm-email?token=${'a'.repeat(43)}`)
    await waitFor(() => expect(window.location.search).toBe(''))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirm email' }))
    expect(await screen.findByText(/Your email is changed/)).toBeInTheDocument()
  })

  it('explains a missing or refused link', async () => {
    const user = userEvent.setup()
    renderAppAt('/confirm-email?token=invalid-token-0000000000')
    await user.click(screen.getByRole('button', { name: 'Confirm email' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid or has expired/)
    expect(screen.getByRole('link', { name: 'Go to Settings' })).toHaveAttribute('href', '/settings#account')
  })
})
