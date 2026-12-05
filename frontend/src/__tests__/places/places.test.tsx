import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/lib/i18n'
import * as maps from '@/lib/maps'
import { BANKS } from '@/data/banks'
import { STEP_GUIDES, guideFor } from '@/data/step-guides'
import { PlaceFinder } from '@/components/places/PlaceFinder'
import { BankChooser } from '@/components/places/BankChooser'
import { StepGuide } from '@/components/checklist/StepGuide'

vi.mock('@/lib/maps', async (orig) => {
  const actual = await orig<typeof import('@/lib/maps')>()
  return { ...actual, hasMapsKey: vi.fn(() => false), searchNearby: vi.fn(), renderMap: vi.fn(async () => {}), geocodeAddress: vi.fn() }
})

const mk = (name: string, distanceKm: number, openNow: boolean | null = null): maps.PlaceResult => ({
  id: name, name, address: `${name} St`, lat: 43.7, lng: -79.4, distanceKm, openNow, phone: '416-555-0100', mapsUrl: null,
})

beforeEach(async () => {
  localStorage.clear()
  vi.mocked(maps.hasMapsKey).mockReturnValue(false)
  await act(() => i18n.changeLanguage('en'))
})
afterEach(() => vi.restoreAllMocks())

describe('geocodeAddress via Places text search', () => {
  const searchByText = vi.fn()
  beforeEach(() => {
    searchByText.mockReset()
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'test-key')
    window.google = { maps: { importLibrary: vi.fn(async () => ({ Place: { searchByText } })) } } as unknown as typeof window.google
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    delete window.google
  })

  it('resolves a postal code to the first place location', async () => {
    searchByText.mockResolvedValue({ places: [{ location: { lat: () => 43.64, lng: () => -79.39 } }] })
    const { geocodeAddress } = await vi.importActual<typeof import('@/lib/maps')>('@/lib/maps')
    expect(await geocodeAddress('m5v3l9')).toEqual({ lat: 43.64, lng: -79.39 })
    expect(searchByText).toHaveBeenCalledWith(expect.objectContaining({ textQuery: 'M5V 3L9, Canada', region: 'ca', maxResultCount: 1 }))
  })

  it('adds Canada to a bare city name', async () => {
    searchByText.mockResolvedValue({ places: [{ location: { lat: () => 43.59, lng: () => -79.64 } }] })
    const { geocodeAddress } = await vi.importActual<typeof import('@/lib/maps')>('@/lib/maps')
    await geocodeAddress('Mississauga')
    expect(searchByText).toHaveBeenCalledWith(expect.objectContaining({ textQuery: 'Mississauga, Canada' }))
  })

  it('returns null when there is no result', async () => {
    searchByText.mockResolvedValue({ places: [] })
    const { geocodeAddress } = await vi.importActual<typeof import('@/lib/maps')>('@/lib/maps')
    expect(await geocodeAddress('zzzz')).toBeNull()
  })
})

describe('maps helpers', () => {
  it('sorts nearest first without mutating', () => {
    const input = [{ distanceKm: 3 }, { distanceKm: 1 }, { distanceKm: 2 }]
    expect(maps.sortByDistance(input).map((x) => x.distanceKm)).toEqual([1, 2, 3])
    expect(input[0].distanceKm).toBe(3)
  })
  it('computes haversine distance', () => {
    const km = maps.haversineKm({ lat: 43.6532, lng: -79.3832 }, { lat: 45.4215, lng: -75.6972 })
    expect(km).toBeGreaterThan(340)
    expect(km).toBeLessThan(360)
  })
  it('builds keyless URLs with encoding', () => {
    expect(maps.buildSearchUrl('RBC Royal Bank branch')).toBe(
      'https://www.google.com/maps/search/?api=1&query=RBC%20Royal%20Bank%20branch',
    )
    expect(maps.buildSearchUrl('bank & co', 'M5V 2T6')).toContain('bank%20%26%20co%20near%20M5V%202T6')
    expect(maps.buildDirectionsUrl({ lat: 43.1, lng: -79.2 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=43.1%2C-79.2',
    )
  })
  it('formats km', () => {
    expect(maps.formatKm(2.34)).toBe('2.3')
    expect(maps.formatKm(12.6)).toBe('13')
  })
})

describe('data integrity', () => {
  it('every guide has https sources, a date and content', () => {
    for (const g of STEP_GUIDES) {
      expect(g.sources.length, g.slug).toBeGreaterThan(0)
      for (const s of g.sources) expect(s.url, g.slug).toMatch(/^https:\/\//)
      expect(g.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(g.documents.length).toBeGreaterThan(0)
      if (g.online) expect(g.online.url).toMatch(/^https:\/\//)
    }
    expect(new Set(STEP_GUIDES.map((g) => g.slug)).size).toBe(STEP_GUIDES.length)
  })
  it('every bank has benefits and sources; only Tangerine is online-only', () => {
    expect(BANKS.map((b) => b.id)).toEqual(['rbc', 'td', 'scotiabank', 'bmo', 'cibc', 'tangerine'])
    for (const b of BANKS) {
      expect(b.benefits.length).toBeGreaterThanOrEqual(3)
      expect(b.sources.length).toBeGreaterThan(0)
      expect(b.siteUrl).toMatch(/^https:\/\//)
      expect(Boolean(b.placeQuery)).toBe(b.id !== 'tangerine')
    }
  })
  it('locale files share identical keys', async () => {
    const mods = import.meta.glob<{ places: Record<string, string> }>('../../locales/*/places.json', { eager: true, import: 'default' })
    const sets = Object.values(mods).map((m) => Object.keys(m.places).sort().join('|'))
    expect(sets).toHaveLength(6)
    expect(new Set(sets).size).toBe(1)
  })
})

describe('PlaceFinder', () => {
  it('without a key shows the keyless Google Maps link', () => {
    render(<PlaceFinder query="Service Canada Centre" label="Nearest" />)
    const a = screen.getByRole('link', { name: 'Open in Google Maps' })
    expect(a).toHaveAttribute('href', maps.buildSearchUrl('Service Canada Centre'))
    expect(screen.queryByRole('button', { name: 'Use my location' })).toBeNull()
  })

  it('shows results nearest first', async () => {
    vi.mocked(maps.hasMapsKey).mockReturnValue(true)
    vi.mocked(maps.searchNearby).mockResolvedValue([mk('Near', 1.2, true), mk('Far', 8.4, false)])
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: 43.7, longitude: -79.4 } } as GeolocationPosition) },
    })
    render(<PlaceFinder query="q" label="Nearest" />)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    const items = await screen.findAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Near')
    expect(items[0]).toHaveTextContent('1.2 km away')
    expect(items[0]).toHaveTextContent('Open now')
    expect(items[1]).toHaveTextContent('Closed now')
  })

  it('explains a denied geolocation prompt', async () => {
    vi.mocked(maps.hasMapsKey).mockReturnValue(true)
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (_: PositionCallback, err: PositionErrorCallback) => err({ code: 1 } as GeolocationPositionError) },
    })
    render(<PlaceFinder query="q" label="Nearest" />)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(await screen.findByText(/permission was denied/)).toBeInTheDocument()
  })

  it('shows empty and error states', async () => {
    vi.mocked(maps.hasMapsKey).mockReturnValue(true)
    vi.mocked(maps.geocodeAddress).mockResolvedValue({ lat: 43.7, lng: -79.4 })
    vi.mocked(maps.searchNearby).mockResolvedValueOnce([])
    render(<PlaceFinder query="q" label="Nearest" />)
    await userEvent.type(screen.getByLabelText('City or postal code'), 'M5V')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(await screen.findByText(/Nothing within 25 km/)).toBeInTheDocument()
  })

  it('offers retry when the search fails', async () => {
    vi.mocked(maps.hasMapsKey).mockReturnValue(true)
    vi.mocked(maps.geocodeAddress).mockResolvedValue({ lat: 43.7, lng: -79.4 })
    vi.mocked(maps.searchNearby).mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([mk('A', 1)])
    render(<PlaceFinder query="q" label="Nearest" />)
    await userEvent.type(screen.getByLabelText('City or postal code'), 'M5V')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getByText('A')).toBeInTheDocument())
  })
})

describe('BankChooser', () => {
  it('choosing a bank persists, shows documents and a keyless branch link', async () => {
    render(<BankChooser />)
    expect(screen.queryByTestId('chosen-bank')).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: /TD/ }))
    expect(localStorage.getItem('landed.bank')).toBe('td')
    expect(screen.getByText(/Documents to open an account/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute(
      'href',
      maps.buildSearchUrl('TD Canada Trust branch'),
    )
  })
  it('restores the saved choice and handles online-only banks', async () => {
    localStorage.setItem('landed.bank', 'tangerine')
    render(<BankChooser />)
    expect(screen.getByRole('radio', { name: /Tangerine/ })).toBeChecked()
    expect(screen.getByText('Online only: no branches')).toBeInTheDocument()
  })
})

describe('StepGuide', () => {
  it('renders nothing for a slug without a guide', () => {
    const { container } = render(<StepGuide slug="refer-a-friend" />)
    expect(container).toBeEmptyDOMElement()
  })
  it('toggles, mounting the finder only when expanded', async () => {
    expect(guideFor('apply-for-sin')).toBeDefined()
    render(<StepGuide slug="apply-for-sin" />)
    const btn = screen.getByRole('button', { name: /Where and how/ })
    expect(btn).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Open in Google Maps' })).toBeNull()
    await userEvent.click(btn)
    expect(btn).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Open in Google Maps' })).toBeInTheDocument()
    expect(screen.getByText(/Last checked 2026-12-04/)).toBeInTheDocument()
    await userEvent.click(btn)
    expect(screen.queryByRole('link', { name: 'Open in Google Maps' })).toBeNull()
  })
  it('flags unverified guides', async () => {
    render(<StepGuide slug="setup-presto" />)
    await userEvent.click(screen.getByRole('button', { name: /Where and how/ }))
    expect(screen.getByText(/Not yet verified/)).toBeInTheDocument()
  })
  it('keeps content direction right-to-left in Farsi', async () => {
    await act(() => i18n.changeLanguage('fa'))
    render(<StepGuide slug="apply-for-sin" />)
    expect(screen.getByRole('button', { name: /کجا و چگونه/ })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
})
