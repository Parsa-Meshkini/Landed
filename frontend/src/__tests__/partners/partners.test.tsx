import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/lib/api-client'
import i18n, { bundles } from '@/lib/i18n'
import { partnerClicks } from '@/lib/mock/partners'
import { SLOW, SLOW_TEST, holdGet, registerAisha, renderAppAt, resetWorld } from '../auth/helpers'

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCKS', 'true'))

beforeEach(async () => {
  await resetWorld()
  await registerAisha(true)
})
afterEach(() => vi.restoreAllMocks())

/** Make one endpoint misbehave while every other call (auth bootstrap, ...) stays real. */
function stub(method: 'get' | 'post', match: RegExp, impl: () => Promise<unknown>) {
  const real = api[method].bind(api) as (path: string, ...rest: unknown[]) => Promise<unknown>
  return vi.spyOn(api, method).mockImplementation(((path: string, ...rest: unknown[]) =>
    match.test(path) ? impl() : real(path, ...rest)) as never)
}

const names = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)

describe('partners page', () => {
  // The app's QueryClient is module-level, so the stubbed-fetch tests run first, on categories no
  // later test reads from a warm cache.
  it('shows a loading state first', async () => {
    const hold = holdGet(/^\/partners/, () => Promise.resolve({ offers: [] }))
    renderAppAt('/partners?category=LANDLORD')
    expect(await screen.findByText('Loading partners', {}, SLOW)).toBeInTheDocument()
    hold.release()
    expect(await screen.findByText(/No offers in this category/, {}, SLOW)).toBeInTheDocument()
  }, SLOW_TEST)

  it('shows an error state with Retry that recovers', async () => {
    const user = userEvent.setup()
    const get = stub('get', /^\/partners/, () => Promise.reject(new Error('down')))
    renderAppAt('/partners?category=TELECOM')
    const alert = await screen.findByRole('alert', undefined, { timeout: 4000 })
    expect(alert).toHaveTextContent('could not load partners')
    get.mockRestore()
    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Lakeshore Mobile (Demo)')).toBeInTheDocument()
  })

  it('lists offers featured first, with sponsored tags and the disclosure', async () => {
    renderAppAt('/partners')
    await screen.findByText('Northstar Bank (Demo)')
    expect(names()).toEqual([
      'GTA Student Living (Demo)',
      'Lakeshore Mobile (Demo)',
      'Northstar Bank (Demo)',
      'Maple Credit Union (Demo)',
      'TransitTalk Wireless (Demo)',
    ])
    expect(screen.getAllByText('Sponsored Partner')).toHaveLength(5)
    expect(screen.getByText('Landed is bank-agnostic')).toBeInTheDocument()
    expect(screen.getByText(/No-fee newcomer chequing/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Review privacy settings' })).toHaveAttribute('href', '/settings/privacy')
  })

  it('filters by ?category= from the URL and via the tabs', async () => {
    const user = userEvent.setup()
    renderAppAt('/partners?category=TELECOM')
    await screen.findByText('Lakeshore Mobile (Demo)')
    expect(names()).toEqual(['Lakeshore Mobile (Demo)', 'TransitTalk Wireless (Demo)'])
    expect(screen.getByRole('link', { name: 'Telecoms' })).toHaveAttribute('aria-current', 'page')
    await user.click(screen.getByRole('link', { name: 'Banks' }))
    await waitFor(() => expect(names()).toEqual(['Northstar Bank (Demo)', 'Maple Credit Union (Demo)']))
    await user.click(screen.getByRole('link', { name: 'All' }))
    await waitFor(() => expect(names()).toHaveLength(5))
  })


  it('logs a click and opens the offer in a new tab via a safe link', async () => {
    const user = userEvent.setup()
    renderAppAt('/partners?category=BANK')
    const link = await screen.findByRole('link', { name: /View offer from Northstar Bank/ })
    expect(link).toHaveAttribute('href', 'https://example.com/partners/northstar-bank')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    link.addEventListener('click', (e) => e.preventDefault()) // jsdom: no navigation
    await user.click(link)
    await waitFor(() => expect(partnerClicks()).toHaveLength(1))
    expect(partnerClicks()[0].offer_id).toBe('00000000-0000-4000-8000-000000000001')
  })

  it('shows an inline error when click logging fails but keeps the link usable', async () => {
    const user = userEvent.setup()
    stub('post', /\/click$/, () => Promise.reject(new Error('boom')))
    renderAppAt('/partners?category=BANK')
    const link = await screen.findByRole('link', { name: /View offer from Northstar Bank/ })
    link.addEventListener('click', (e) => e.preventDefault())
    await user.click(link)
    expect(await screen.findByRole('alert')).toHaveTextContent('could not record this visit')
    expect(screen.getByRole('link', { name: /View offer from Northstar Bank/ })).toHaveAttribute('href')
  })



  it('renders right-to-left in Farsi with translated copy', async () => {
    await act(() => i18n.changeLanguage('fa'))
    renderAppAt('/partners')
    const fa = bundles.fa.partnersPage as { title: string; offer: { sponsored: string } }
    expect(await screen.findByRole('heading', { level: 1, name: fa.title })).toBeInTheDocument()
    await screen.findByText('Northstar Bank (Demo)')
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getAllByText(fa.offer.sponsored)).toHaveLength(5)
  })
})

describe('partners mock backend', () => {
  it('404s an unknown offer and rejects an invalid category', async () => {
    await expect(api.post('/partners/nope/click')).rejects.toMatchObject({ status: 404, code: 'PARTNER_NOT_FOUND' })
    await expect(api.get('/partners', { query: { category: 'X' } })).rejects.toMatchObject({ status: 422 })
  })
})
