/**
 * Owned by P-5.1 (partners). Mirrors backend `partner_service`: active offers only, featured
 * first then by name, every offer `sponsored`; a click is always logged but only linked to the
 * user when they opted in to analytics/partner offers (the privacy mock is not consulted here,
 * so mock clicks are logged anonymously). Names are fictional demo brands (example.com).
 */
import type { PartnerCategory, PartnerClickResponse, PartnerListResponse, PartnerOfferOut } from '@/types/models'
import { currentUser, fail, featureState, newId, saveDb, type MockRoute } from './db'

type Seed = [slug: string, name: string, category: PartnerCategory, featured: boolean]

const SEED: Seed[] = [
  ['northstar-bank', 'Northstar Bank (Demo)', 'BANK', true],
  ['maple-credit-union', 'Maple Credit Union (Demo)', 'BANK', false],
  ['lakeshore-mobile', 'Lakeshore Mobile (Demo)', 'TELECOM', true],
  ['transit-talk', 'TransitTalk Wireless (Demo)', 'TELECOM', false],
  ['gta-student-living', 'GTA Student Living (Demo)', 'LANDLORD', true],
]

const OFFERS: PartnerOfferOut[] = SEED.map(([slug, name, category, featured], i) => ({
  id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
  name,
  category,
  tagline_key: `partner.${slug}.tagline`,
  cta_url: `https://example.com/partners/${slug}`,
  featured,
  sponsored: true,
}))

export interface MockPartnerClick {
  id: string
  offer_id: string
  user_id: string | null
  created_at: string
}

/** The click log, exposed for tests. */
export const partnerClicks = () => featureState<MockPartnerClick[]>('partners', () => [])

const CATEGORIES: PartnerCategory[] = ['BANK', 'TELECOM', 'LANDLORD']

export const routes: MockRoute[] = [
  [
    'GET',
    /^\/partners$/,
    ({ query }) => {
      currentUser()
      const category = query.category
      if (category !== undefined && category !== '' && !CATEGORIES.includes(category as PartnerCategory)) {
        fail(422, 'VALIDATION_ERROR', 'Invalid category.')
      }
      const offers = OFFERS.filter((o) => !category || o.category === category).sort(
        (a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name),
      )
      return { offers } satisfies PartnerListResponse
    },
  ],
  [
    'POST',
    /^\/partners\/([^/]+)\/click$/,
    ({ params }) => {
      currentUser()
      const offer = OFFERS.find((o) => o.id === params[0])
      if (!offer) fail(404, 'PARTNER_NOT_FOUND', "That partner offer doesn't exist or is no longer available")
      const click: MockPartnerClick = {
        id: newId(),
        offer_id: offer.id,
        user_id: null,
        created_at: new Date().toISOString(),
      }
      partnerClicks().push(click)
      saveDb()
      return { click_id: click.id, redirect_url: offer.cta_url } satisfies PartnerClickResponse
    },
  ],
]
