import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/lib/i18n'
import { LandingPage } from '@/pages/marketing/LandingPage'
import { PricingPage } from '@/pages/marketing/PricingPage'

afterEach(async () => {
  await act(() => i18n.changeLanguage('en'))
})

const renderAt = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>)
const hrefs = (name: RegExp) => screen.getAllByRole('link', { name }).map((a) => a.getAttribute('href'))

describe('LandingPage', () => {
  it('renders the tagline as the single h1', () => {
    renderAt(<LandingPage />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Land, then build credit.')
  })

  it('links CTAs to signup, login and pricing', () => {
    renderAt(<LandingPage />)
    expect(hrefs(/get started/i)).toEqual(expect.arrayContaining(['/signup']))
    expect(hrefs(/get started free/i).every((h) => h === '/signup')).toBe(true)
    expect(hrefs(/^log in$/i)).toContain('/login')
    expect(hrefs(/pricing/i)).toContain('/pricing')
  })

  it('shows the tools, comparison table, stats attribution and SIN promise', () => {
    renderAt(<LandingPage />)
    expect(screen.getByText('First 90 Days Checklist')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(7)
    expect(within(table).getByText('Free, or CA$5.99/mo for Plus')).toBeInTheDocument()
    expect(screen.getByText(/Group 9 \(ENTR 3400\)/)).toBeInTheDocument()
    expect(screen.getByText(/never store your SIN\. Landed follows PIPEDA/)).toBeInTheDocument()
  })

  it('does not claim to report to credit bureaus in the comparison (#110)', () => {
    renderAt(<LandingPage />)
    const row = screen.getByRole('row', { name: /credit bureaus/i })
    expect(within(row).getAllByRole('cell')[0]).toHaveTextContent(/^Not yet/)
  })
})

describe('PricingPage', () => {
  it('renders three plans with Plus at CA$5.99', () => {
    renderAt(<PricingPage />)
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByText('CA$5.99')).toBeInTheDocument()
    expect(screen.getByText('Landed Plus')).toBeInTheDocument()
    expect(screen.getByText('Campus Pass')).toBeInTheDocument()
  })

  it('presents Campus Pass as a CA$100 organization plan, never as free', () => {
    renderAt(<PricingPage />)
    const card = screen.getByText('Campus Pass').closest('li')!
    expect(card).toHaveTextContent('CA$100')
    expect(card).toHaveTextContent(/organization/i)
    expect(card).not.toHaveTextContent(/free/i)
    expect(card).not.toHaveTextContent(/YORK2026/)
    expect(screen.getByRole('link', { name: /organization code/i })).toHaveAttribute('href', '/signup')
    expect(screen.getByRole('link', { name: /get plus/i })).toHaveAttribute('href', '/signup')
  })

  it('writes every plan price in Canadian dollars the same way (#66)', () => {
    renderAt(<PricingPage />)
    const prices = screen.getAllByRole('listitem').filter((li) => li.querySelector('h2'))
      .map((li) => li.querySelector('.font-display')!.textContent)
    expect(prices).toEqual(['CA$0', 'CA$5.99', 'CA$100'])
  })

  it('formats prices for the active language (#66)', async () => {
    renderAt(<PricingPage />)
    await act(() => i18n.changeLanguage('fr'))
    const plus = screen.getByText('Landed Plus').closest('li')!
    expect(plus.textContent?.replace(/\s/g, ' ')).toContain('5,99 $CA')
    expect(plus).not.toHaveTextContent(/CAD/)
  })

  it('says before signup that payments are not sent to credit bureaus (#110)', () => {
    renderAt(<PricingPage />)
    expect(screen.getByText('Landed Plus').closest('li')).toHaveTextContent(/not sent to credit bureaus yet/)
  })

  it('states the simulated reporting caveat in the FAQ', () => {
    renderAt(<PricingPage />)
    expect(screen.getByText(/simulated inside Landed/)).toBeInTheDocument()
  })
})

describe('localization', () => {
  it('switches to rtl in Farsi and translates the pages', async () => {
    renderAt(<PricingPage />)
    await act(() => i18n.changeLanguage('fa'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('قیمت‌گذاری')
  })
})
