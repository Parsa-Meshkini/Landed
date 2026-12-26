import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderAppAt, resetWorld } from './helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)

const TOKEN = 'a'.repeat(43)

describe('forgot password', () => {
  it('is linked from the login page', async () => {
    const user = userEvent.setup()
    renderAppAt('/login')
    await user.click(screen.getByRole('link', { name: 'Forgot your password?' }))
    expect(await screen.findByRole('heading', { name: 'Reset your password' })).toBeInTheDocument()
  })

  it('rejects a malformed email before calling the API', async () => {
    const user = userEvent.setup()
    renderAppAt('/forgot-password')
    await user.type(screen.getByLabelText('Email'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect((await screen.findAllByText(/valid email address/i)).length).toBeGreaterThan(0)
    expect(screen.queryByTestId('forgot-sent')).not.toBeInTheDocument()
  })

  it('shows the same confirmation for any email', async () => {
    const user = userEvent.setup()
    renderAppAt('/forgot-password')
    await user.type(screen.getByLabelText('Email'), 'nobody@example.com')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByTestId('forgot-sent')).toHaveTextContent(/If an account exists/)
  })
})

describe('reset password', () => {
  it('sets a new password and points back to log in; the token leaves the URL', async () => {
    const user = userEvent.setup()
    renderAppAt(`/reset-password?token=${TOKEN}`)
    await user.type(screen.getByLabelText('New password'), 'sunny-kayak-river-9')
    await user.type(screen.getByLabelText('Retype the new password'), 'sunny-kayak-river-9')
    await user.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(await screen.findByTestId('reset-done')).toBeInTheDocument()
    await waitFor(() => expect(window.location.search).toBe(''))
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
  })

  it('checks the two passwords match and are not weak', async () => {
    const user = userEvent.setup()
    renderAppAt(`/reset-password?token=${TOKEN}`)
    await user.type(screen.getByLabelText('New password'), 'password123')
    await user.type(screen.getByLabelText('Retype the new password'), 'different-pass-1')
    await user.click(screen.getByRole('button', { name: 'Save new password' }))
    expect((await screen.findAllByText(/too common/i)).length).toBeGreaterThan(0)
    expect(screen.getAllByText('The passwords do not match.').length).toBeGreaterThan(0)
  })

  it('offers a new link when the token is missing or refused', async () => {
    renderAppAt('/reset-password')
    expect(await screen.findByText('This reset link is invalid or has expired.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute('href', '/forgot-password')
  })

  it('treats a cut-off link as invalid', async () => {
    renderAppAt('/reset-password?token=abc')
    expect(await screen.findByText('This reset link is invalid or has expired.')).toBeInTheDocument()
  })

  it('shows the invalid-link state when the server rejects the token', async () => {
    const user = userEvent.setup()
    renderAppAt('/reset-password?token=invalid-token-0000000000')
    await user.type(screen.getByLabelText('New password'), 'sunny-kayak-river-9')
    await user.type(screen.getByLabelText('Retype the new password'), 'sunny-kayak-river-9')
    await user.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(await screen.findByText('This reset link is invalid or has expired.')).toBeInTheDocument()
  })
})
