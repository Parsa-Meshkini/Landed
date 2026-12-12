import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, setAccessToken } from '@/lib/api-client'
import { registerAisha, renderAppAt, resetWorld } from './helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)

async function fillSignup(user: ReturnType<typeof userEvent.setup>, email = 'aisha@york.ca', password = 'correct-horse') {
  await user.type(screen.getByLabelText('Full name'), 'Aisha')
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.type(screen.getByLabelText('Confirm password'), password)
}

describe('signup', () => {
  it('creates an account and lands on onboarding', async () => {
    const user = userEvent.setup()
    renderAppAt('/signup')
    await fillSignup(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Step 1 of 4')).toBeInTheDocument()
  })

  it('has no code fields; an invite link code is carried to the onboarding code step', async () => {
    const user = userEvent.setup()
    renderAppAt('/signup?ref=FRND1234')
    expect(screen.queryByLabelText(/referral code/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/campus pass code/i)).not.toBeInTheDocument()
    await fillSignup(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByText('Step 1 of 4')
    const me = await api.get<{ tier: string; locale: string }>('/auth/me')
    expect(me.tier).toBe('FREE') // nothing redeemed until the code step
    expect(me.locale).toBe('en')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'International student' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'In my first week' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByLabelText('Code')).toHaveValue('FRND1234')
    expect(screen.getByLabelText('Friend referral code')).toBeChecked()
  })

  it('requires the password to be typed twice, identically', async () => {
    const user = userEvent.setup()
    renderAppAt('/signup')
    await user.type(screen.getByLabelText('Full name'), 'Aisha')
    await user.type(screen.getByLabelText('Email'), 'aisha@york.ca')
    await user.type(screen.getByLabelText('Password'), 'correct-horse')
    await user.type(screen.getByLabelText('Confirm password'), 'correct-hors')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getAllByText('The passwords do not match.').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Confirm password')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('Step 1 of 4')).not.toBeInTheDocument()
  })

  it('says how long to wait when sign-up is rate limited (#34)', async () => {
    const spy = vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(429, 'RATE_LIMITED', 'Too many requests. Try again in 17 seconds.', 17),
    )
    try {
      const user = userEvent.setup()
      renderAppAt('/signup')
      await fillSignup(user)
      await user.click(screen.getByRole('button', { name: 'Create account' }))
      expect(await screen.findByText('Too many attempts. Try again in 17 seconds.')).toBeInTheDocument()
      expect(screen.queryByText('We could not create your account. Please try again.')).not.toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })

  it('shows a login link when the email is taken', async () => {
    await registerAisha(false)
    await api.post('/auth/logout') // an anonymous visitor whose email already has an account
    setAccessToken(null)
    const user = userEvent.setup()
    renderAppAt('/signup')
    await fillSignup(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    const link = await screen.findByRole('link', { name: 'Log in instead' }, { timeout: 3000 })
    expect(link).toHaveAttribute('href', '/login')
    expect(link.closest('[role="alert"]')).toHaveTextContent(/already exists/i)
  })

  it('refuses a common password before calling the API, and shows a refusal from the server too (#62)', async () => {
    const user = userEvent.setup()
    const post = vi.spyOn(api, 'post')
    renderAppAt('/signup')
    await fillSignup(user, 'aisha@york.ca', 'Password123!')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getAllByText(/too common or easy to guess/).length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true')
    expect(post).not.toHaveBeenCalledWith('/auth/register', expect.anything(), expect.anything())

    // A server-side WEAK_PASSWORD (its list may be longer) lands on the same field.
    post.mockRejectedValueOnce(new ApiError(422, 'WEAK_PASSWORD', 'weak'))
    await user.clear(screen.getByLabelText('Password'))
    await user.clear(screen.getByLabelText('Confirm password'))
    await user.type(screen.getByLabelText('Password'), 'blue-kettle-42')
    await user.type(screen.getByLabelText('Confirm password'), 'blue-kettle-42')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true'))
    expect(screen.getByLabelText('Password')).toHaveFocus()
  })

  it('validates client-side without calling the API', async () => {
    const user = userEvent.setup()
    renderAppAt('/signup')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getAllByText('Enter your name.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Retype your password.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Enter your email address.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Enter your password.').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0)

    await user.type(screen.getByLabelText('Full name'), 'Aisha')
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Password'), 'short')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getAllByText('Use at least 8 characters.').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('toggles password visibility', async () => {
    const user = userEvent.setup()
    renderAppAt('/signup')
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
    await user.click(screen.getAllByRole('button', { name: 'Show' })[0]!)
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
  })
})

describe('login', () => {
  async function seed(done: boolean) {
    await registerAisha(done)
    await api.post('/auth/logout') // clears the mock cookie and the in-memory token
  }

  it('logs in and goes to the dashboard', async () => {
    await seed(true)
    const user = userEvent.setup()
    renderAppAt('/login')
    await user.type(screen.getByLabelText('Email'), 'aisha@york.ca')
    await user.type(screen.getByLabelText('Password'), 'correct-horse')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
  })

  it('says how long to wait when login is rate limited (#34)', async () => {
    const spy = vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(429, 'RATE_LIMITED', 'Too many requests. Try again in 17 seconds.', 17),
    )
    try {
      const user = userEvent.setup()
      renderAppAt('/login')
      await user.type(screen.getByLabelText('Email'), 'aisha@york.ca')
      await user.type(screen.getByLabelText('Password'), 'correct-horse')
      await user.click(screen.getByRole('button', { name: 'Log in' }))
      expect(await screen.findByText('Too many attempts. Try again in 17 seconds.')).toBeInTheDocument()
      expect(screen.queryByText('Something went wrong on our side. Please try again.')).not.toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })

  it('shows a localized message for INVALID_CREDENTIALS', async () => {
    await seed(true)
    const user = userEvent.setup()
    renderAppAt('/login')
    await user.type(screen.getByLabelText('Email'), 'aisha@york.ca')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText(/Email or password is incorrect/)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  it('validates empty fields', async () => {
    const user = userEvent.setup()
    renderAppAt('/login')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(screen.getAllByText('Enter your email address.').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Enter your password.').length).toBeGreaterThan(0)
  })

  it('sends a signed-in visitor from / to the dashboard, or to onboarding if unfinished', async () => {
    await registerAisha(true)
    setAccessToken(null)
    renderAppAt('/')
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
  })

  it('sends a signed-in visitor with unfinished onboarding from / to onboarding', async () => {
    await registerAisha(false)
    setAccessToken(null)
    renderAppAt('/')
    await waitFor(() => expect(window.location.pathname).toBe('/onboarding'))
  })

  it.each(['/login', '/signup'])('redirects a signed-in visitor away from %s', async (path) => {
    await registerAisha(true) // signed in; the provider restores the session through the mock cookie
    setAccessToken(null)
    renderAppAt(path)
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
  })
})
