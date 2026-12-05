/**
 * Neutral bank facts for newcomers. No ranking, no sponsored placement.
 * Offers change often: every bank page links to the bank's own site for current terms.
 * Only facts read from an official page are marked verified.
 */

export interface Bank {
  id: string
  name: string
  program: string
  benefits: string[]
  /** Bank-specific note about documents, if any. */
  docNote?: string
  onlineUrl?: string
  /** Undefined means online-only: no branches. */
  placeQuery?: string
  siteUrl: string
  sources: { title: string; url: string }[]
  lastVerified: string
  verified: boolean
}

export const GENERIC_BANK_DOCUMENTS = [
  'Passport or other government-issued photo ID',
  'Your immigration document: study or work permit, PR card or COPR',
  'Your SIN if you have one (ask the bank what is needed if you do not yet)',
  'A Canadian address if you have one, and your contact details',
]

const D = '2026-12-04'

export const BANKS: Bank[] = [
  {
    id: 'rbc',
    name: 'RBC Royal Bank',
    program: 'RBC Advantage for Newcomers',
    benefits: [
      'Newcomer banking package for people new to Canada',
      'Credit card options for people without a Canadian credit history',
      'Ask about fee waivers on the chequing account',
    ],
    onlineUrl: 'https://www.rbc.com/newcomers/',
    placeQuery: 'RBC Royal Bank branch',
    siteUrl: 'https://www.rbc.com/newcomers/',
    sources: [{ title: 'RBC newcomers', url: 'https://www.rbc.com/newcomers/' }],
    lastVerified: D,
    verified: false,
  },
  {
    id: 'td',
    name: 'TD',
    program: 'TD New to Canada Banking Package',
    benefits: [
      'Package advertised as worth up to $2,400 in value for newcomers (conditions apply)',
      'Pre-arrival banking: open accounts before you land',
      'Support in over 80 languages',
      'Credit card options for building Canadian credit history',
    ],
    onlineUrl: 'https://www.td.com/ca/en/personal-banking/solutions/new-to-canada',
    placeQuery: 'TD Canada Trust branch',
    siteUrl: 'https://www.td.com/ca/en/personal-banking/solutions/new-to-canada',
    docNote: 'TD recommends booking an appointment with a banking specialist for exact eligibility and fees.',
    sources: [{ title: 'TD New to Canada', url: 'https://www.td.com/ca/en/personal-banking/solutions/new-to-canada' }],
    lastVerified: D,
    verified: true,
  },
  {
    id: 'scotiabank',
    name: 'Scotiabank',
    program: 'StartRight',
    benefits: [
      'Newcomer program for people new to Canada',
      'Credit card options for people without a Canadian credit history',
      'Ask about fee waivers on the first year of banking',
    ],
    placeQuery: 'Scotiabank branch',
    siteUrl: 'https://www.scotiabank.com',
    sources: [{ title: 'Scotiabank', url: 'https://www.scotiabank.com' }],
    lastVerified: D,
    verified: false,
  },
  {
    id: 'bmo',
    name: 'BMO',
    program: 'NewStart',
    benefits: [
      'Newcomer program for people new to Canada',
      'Credit card options for people without a Canadian credit history',
      'Ask about fee waivers on the first year of banking',
    ],
    placeQuery: 'BMO Bank of Montreal branch',
    siteUrl: 'https://www.bmo.com',
    sources: [{ title: 'BMO', url: 'https://www.bmo.com' }],
    lastVerified: D,
    verified: false,
  },
  {
    id: 'cibc',
    name: 'CIBC',
    program: 'Smart Start for Newcomers',
    benefits: [
      'Newcomer program for people new to Canada',
      'Credit card options for people without a Canadian credit history',
      'Ask about fee waivers on the first year of banking',
    ],
    placeQuery: 'CIBC branch',
    siteUrl: 'https://www.cibc.com',
    sources: [{ title: 'CIBC', url: 'https://www.cibc.com' }],
    lastVerified: D,
    verified: false,
  },
  {
    id: 'tangerine',
    name: 'Tangerine',
    program: 'Online-only banking',
    benefits: [
      'No branches: everything is done online or by phone',
      'Useful if you prefer to open an account from home',
      'Check the site for newcomer-specific rules',
    ],
    onlineUrl: 'https://www.tangerine.ca',
    siteUrl: 'https://www.tangerine.ca',
    sources: [{ title: 'Tangerine', url: 'https://www.tangerine.ca' }],
    lastVerified: D,
    verified: false,
  },
]
