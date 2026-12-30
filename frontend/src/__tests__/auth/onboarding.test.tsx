import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, setAccessToken } from '@/lib/api-client'
import type { User } from '@/types/models'
import { registerAisha, renderAppAt, resetWorld } from './helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(resetWorld)

async function signedUp() {
  await registerAisha(false)
  setAccessToken(null) // reload: the provider restores the session via the mock cookie
}

describe('onboarding wizard', () => {
  it('walks four steps, flips to RTL for Farsi, saves the profile and reaches the dashboard', async () => {
    await signedUp()
    const user = userEvent.setup()
    renderAppAt('/onboarding')

    expect(await screen.findByText('Step 1 of 4')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Which language do you prefer?' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'فارسی' }))
    expect(document.documentElement.dir).toBe('rtl')
    await user.click(screen.getByRole('radio', { name: 'English' }))
    expect(document.documentElement.dir).toBe('ltr')
    await user.click(screen.getByRole('radio', { name: 'Français' }))
    await user.click(screen.getByRole('button', { name: 'Continuer' }))

    // Step 2: required choice, focus moved to heading
    const heading = await screen.findByRole('heading', { name: 'Quel est votre statut au Canada?' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(screen.getByText('Étape 2 sur 4')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choisissez une option')
    // Every option is outlined in the error colour until one is picked
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-invalid', 'true')
      expect(radio.closest('label')).toHaveClass('border-destructive')
    }
    await user.click(screen.getByRole('radio', { name: 'Étudiant international' }))
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).not.toHaveAttribute('aria-invalid')
      expect(radio.closest('label')).not.toHaveClass('border-destructive')
    }
    await user.click(screen.getByRole('button', { name: 'Continuer' }))

    // Step 3: city defaults to Toronto
    await screen.findByText('Étape 3 sur 4')
    expect(screen.getByLabelText('Ville')).toHaveValue('Toronto')
    await user.click(screen.getByRole('radio', { name: 'Ma première semaine' }))
    await user.click(screen.getByRole('button', { name: 'Continuer' }))

    // Step 4: back works, then skip
    await screen.findByText('Étape 4 sur 4')
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    await screen.findByText('Étape 3 sur 4')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))
    await screen.findByText('Étape 4 sur 4')
    await user.click(screen.getByRole('button', { name: 'Passer pour l\'instant' }))

    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
    const me = await api.get<User>('/profile')
    expect(me).toMatchObject({
      locale: 'fr',
      newcomer_status: 'international_student',
      arrival_stage: 'week_1',
      city: 'Toronto',
      onboarding_done: true,
    })
  })

  it('applies a Campus Pass code entered on the last step', async () => {
    await signedUp()
    const user = userEvent.setup()
    renderAppAt('/onboarding')
    await screen.findByText('Step 1 of 4')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'Work permit holder' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'Before I arrive' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.type(await screen.findByLabelText('Code'), 'TMU-9RHT-B3WN')
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'))
    expect((await api.get<User>('/profile')).tier).toBe('CAMPUS_PASS')
  })

  it('suggests cities as you type and picks one with the keyboard or mouse', async () => {
    await signedUp()
    const user = userEvent.setup()
    renderAppAt('/onboarding')
    await screen.findByText('Step 1 of 4')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'Work permit holder' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'In my first week' }))

    const city = screen.getByRole('combobox', { name: 'City' })
    expect(city).toHaveAttribute('aria-expanded', 'false') // prefilled Toronto: no popup
    await user.clear(city)
    await user.type(city, 'montr')
    expect(city).toHaveAttribute('aria-expanded', 'true')
    const list = screen.getByRole('listbox', { name: 'City: suggestions' })
    expect(list).toBeVisible()
    expect(screen.getByRole('option', { name: /Montréal/ })).toBeInTheDocument()

    await user.keyboard('{ArrowDown}')
    expect(city.getAttribute('aria-activedescendant')).toBeTruthy()
    await user.keyboard('{Enter}') // picks the city, does not submit the step
    expect(city).toHaveValue('Montréal')
    expect(screen.getByText('Step 3 of 4')).toBeInTheDocument()

    await user.clear(city)
    await user.type(city, 'van')
    await user.click(screen.getByRole('option', { name: /Vancouver/ }))
    expect(city).toHaveValue('Vancouver')
    expect(city).toHaveAttribute('aria-expanded', 'false')

    await user.clear(city)
    await user.type(city, 'Smallville')
    expect(screen.getByText(/No city in our list matches/)).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('Step 4 of 4')
    expect((await api.get<User>('/profile')).city).toBe('Smallville') // free text allowed
  })

  it('resumes at the step the user reached after a reload instead of restarting at the language step (#45)', async () => {
    await signedUp()
    const user = userEvent.setup()
    const first = renderAppAt('/onboarding')

    await screen.findByText('Step 1 of 4')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('Step 2 of 4')
    await user.click(screen.getByRole('radio', { name: 'International student' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('Step 3 of 4')

    // Reload: unmount, drop the in-memory token, mount again.
    first.unmount()
    setAccessToken(null)
    renderAppAt('/onboarding')
    expect(await screen.findByText('Step 3 of 4')).toBeInTheDocument()
    expect(screen.queryByText('Step 1 of 4')).not.toBeInTheDocument()
  })

  it('resumes from the saved profile when no step is stored (another browser or cleared storage)', async () => {
    await registerAisha(false)
    await api.patch('/profile', { newcomer_status: 'work_permit' })
    setAccessToken(null)
    localStorage.clear()
    renderAppAt('/onboarding')
    expect(await screen.findByText('Step 3 of 4')).toBeInTheDocument()
  })

  it('explains a rejected code on the Code field instead of a generic save error (#30)', async () => {
    await signedUp()
    const user = userEvent.setup()
    renderAppAt('/onboarding')

    await screen.findByText('Step 1 of 4')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'Work permit holder' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(await screen.findByRole('radio', { name: 'In my first week' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('Step 4 of 4')
    const field = screen.getByLabelText('Code')
    await user.type(field, 'BADCODE99')
    // What a screen reader reads is the field's state at the moment it receives focus.
    let atFocus: { invalid: string | null; description: string } | null = null
    field.addEventListener(
      'focus',
      () => {
        atFocus = {
          invalid: field.getAttribute('aria-invalid'),
          description: (field.getAttribute('aria-describedby') ?? '')
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent ?? '')
            .join(' ')
            .trim(),
        }
      },
      { once: true },
    )
    await user.click(screen.getByRole('button', { name: 'Finish' }))

    expect(await screen.findByText(/That Campus Pass code is not valid/)).toBeInTheDocument()
    expect(screen.queryByText(/could not save that/i)).not.toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')
    // Focus moves to the field so screen readers announce the error (it is the field's description).
    await waitFor(() => expect(field).toHaveFocus())
    expect(atFocus).toMatchObject({ invalid: 'true', description: expect.stringMatching(/That Campus Pass code is not valid/) })
    expect(field).toHaveAccessibleDescription(/That Campus Pass code is not valid/)
    expect(window.location.pathname).toBe('/onboarding')

    await user.type(field, 'x') // editing clears the error
    expect(field).not.toHaveAttribute('aria-invalid')
  })

  it('explains an unknown or own referral code, not a generic error (#30)', async () => {
    const res = await registerAisha(false)
    await api.patch('/profile', { newcomer_status: 'work_permit', arrival_stage: 'week_1' })
    setAccessToken(null)
    const user = userEvent.setup()
    renderAppAt('/onboarding')

    await screen.findByText('Step 4 of 4')
    await user.click(screen.getByRole('radio', { name: 'Friend referral code' }))
    const field = screen.getByLabelText('Code')

    await user.type(field, 'NOSUCH99')
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText(/That referral code doesn't exist/)).toBeInTheDocument()
    await waitFor(() => expect(field).toHaveFocus())

    const own = (await api.get<User>('/profile')).referral_code
    expect(res.user.referral_code).toBe(own)
    await user.clear(field)
    await user.type(field, own)
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText(/can't use your own referral code/)).toBeInTheDocument()
    expect(screen.queryByText(/could not save that/i)).not.toBeInTheDocument()
  })
})
