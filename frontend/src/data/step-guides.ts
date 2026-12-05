/**
 * Static "where & how" guides per checklist step. English content, Ontario first.
 * Rule: say less rather than guess. `verified: false` shows a visible notice in the UI.
 * Provinces can be added later by keying guides on (slug, province).
 */

export interface GuideLink {
  label: string
  url: string
  note: string
}

export interface StepGuideData {
  slug: string
  online?: GuideLink
  inPerson?: { placeQuery: string; label: string; note: string }
  /** Show the bank comparison + branch finder instead of a single place search. */
  bankChooser?: boolean
  documents: string[]
  tips: string[]
  cost?: string
  sources: { title: string; url: string }[]
  lastVerified: string
  verified: boolean
}

const D = '2026-12-04'

export const STEP_GUIDES: StepGuideData[] = [
  {
    slug: 'apply-for-sin',
    online: {
      label: 'Apply for a SIN online',
      url: 'https://www.canada.ca/en/employment-social-development/services/sin/apply.html',
      note: 'Online is the fastest option. You can also apply by mail or in person.',
    },
    inPerson: {
      placeQuery: 'Service Canada Centre',
      label: 'Nearest Service Canada Centre',
      note: 'Check the Service Canada site before you go: some services need an appointment.',
    },
    documents: [
      'A primary identity document: work or study permit, Permanent Resident card or COPR, citizenship certificate or birth certificate',
      'A secondary document if you are the age of majority: passport or other government-issued ID showing your name and date of birth',
      'The completed SIN application form',
      'Clear, valid copies in English or French',
    ],
    tips: [
      'There is no fee to apply for a SIN. Do not pay anyone for a "SIN service".',
      'A SIN starting with 9 is temporary and expires with your permit. Update it when your status changes.',
      'Landed never asks for your SIN.',
    ],
    cost: 'Free',
    sources: [
      { title: 'Apply for a SIN (Canada.ca)', url: 'https://www.canada.ca/en/employment-social-development/services/sin/apply.html' },
    ],
    lastVerified: D,
    verified: true,
  },
  {
    slug: 'setup-health-coverage',
    online: {
      label: 'Apply for OHIP and a health card',
      url: 'https://www.ontario.ca/page/apply-ohip-and-get-health-card',
      note: 'Official Ontario page with eligibility, documents and the waiting-period rules.',
    },
    inPerson: {
      placeQuery: 'ServiceOntario centre',
      label: 'Nearest ServiceOntario centre',
      note: 'International students are usually covered by their university plan (UHIP), not OHIP. Ask your school.',
    },
    documents: [
      'Proof of citizenship or immigration status (permit, PR card or COPR)',
      'Proof of Ontario residency (for example a lease or utility bill)',
      'Proof of identity with your signature',
      'Check the official page for the exact current list for your status',
    ],
    tips: [
      'Some newcomers face a waiting period before OHIP starts. Check the official page for your case and consider private cover until then.',
      'International students: ask your university about UHIP before you pay for private insurance.',
    ],
    sources: [{ title: 'Apply for OHIP (Ontario.ca)', url: 'https://www.ontario.ca/page/apply-ohip-and-get-health-card' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'setup-presto',
    online: {
      label: 'Get a PRESTO card',
      url: 'https://www.prestocard.ca',
      note: 'Order online or find a retailer from the PRESTO site.',
    },
    inPerson: {
      placeQuery: 'PRESTO card retailer Shoppers Drug Mart',
      label: 'Places that may sell PRESTO cards',
      note: 'Confirm on the PRESTO site which locations sell cards.',
    },
    documents: ['No documents needed for a standard adult card', 'A payment method to load a balance'],
    tips: ['Ask your school or transit agency about student or discounted fares.'],
    sources: [{ title: 'PRESTO', url: 'https://www.prestocard.ca' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'get-phone-plan',
    inPerson: {
      placeQuery: 'mobile phone store Rogers Bell Telus',
      label: 'Phone stores near you',
      note: 'Rogers, Bell and Telus have stores. Fido, Koodo, Virgin Plus and Freedom are among other brands.',
    },
    documents: [
      'Government-issued photo ID (passport)',
      'Proof of address or a payment method; some carriers may ask for a deposit without Canadian credit history',
    ],
    tips: ['Compare prepaid and month-to-month plans before signing a contract.', 'Ask whether the carrier reports on-time bill payments to credit bureaus.'],
    sources: [{ title: 'Canadian Radio-television and Telecommunications Commission', url: 'https://crtc.gc.ca' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'enable-phone-bill-reporting',
    inPerson: {
      placeQuery: 'mobile phone store',
      label: 'Phone stores near you',
      note: 'Ask your carrier whether it reports on-time payments, or use the carrier app.',
    },
    documents: ['Your account number', 'Photo ID if you visit a store'],
    tips: ['Only reported payments help your credit history. Confirm with your carrier.'],
    sources: [{ title: 'Financial Consumer Agency of Canada', url: 'https://www.canada.ca/en/financial-consumer-agency.html' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'open-chequing-account',
    bankChooser: true,
    documents: ['See the chosen bank for the documents to bring'],
    tips: ['Compare the newcomer offers and fees, then check the bank site for current terms.'],
    sources: [{ title: 'Opening a bank account (Financial Consumer Agency of Canada)', url: 'https://www.canada.ca/en/financial-consumer-agency.html' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'apply-first-credit-card',
    bankChooser: true,
    documents: ['See the chosen bank for the documents to bring'],
    tips: ['Apply for one card at a time: each application can affect your credit score.'],
    sources: [{ title: 'Credit cards (Financial Consumer Agency of Canada)', url: 'https://www.canada.ca/en/financial-consumer-agency.html' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'register-cra-my-account',
    online: {
      label: 'Register for CRA My Account',
      url: 'https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html',
      note: 'Register with a sign-in partner (participating banks) or a CRA user ID and password.',
    },
    documents: [
      'Your Social Insurance Number',
      'Your date of birth',
      'Information from a tax return or notice of assessment, if you have filed before',
      'A phone to receive a CRA security code, or ID for document verification',
    ],
    tips: ['Use your own credentials only. Do not use autofill on a shared device.', 'The CRA never asks you to pay by gift card or text link.'],
    cost: 'Free',
    sources: [
      { title: 'CRA My Account (Canada.ca)', url: 'https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html' },
    ],
    lastVerified: D,
    verified: true,
  },
  {
    slug: 'file-first-tax-return',
    online: {
      label: 'File online with certified software',
      url: 'https://www.canada.ca/en/revenue-agency/services/e-services/filing-your-income-tax-return-online.html',
      note: 'Several free options exist; see the CRA page.',
    },
    inPerson: {
      placeQuery: 'free tax clinic community volunteer income tax program',
      label: 'Free tax clinics near you',
      note: 'CVITP clinics help people with modest income and simple tax situations. Use the CRA clinic locator for confirmed locations.',
    },
    documents: [
      'Your SIN',
      'Tax slips (T4, T2202 for students, T4A and others)',
      'Receipts for claims such as tuition, rent or transit where they apply',
      'Your arrival date in Canada',
    ],
    tips: ['Filing even with no income can unlock benefits and credits.', 'Free clinic volunteers do not charge. Avoid anyone who bills a percentage of your refund.'],
    cost: 'Free with CVITP clinics or free software',
    sources: [
      { title: 'Free tax clinics (CRA)', url: 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/community-volunteer-income-tax-program.html' },
    ],
    lastVerified: D,
    verified: true,
  },
  {
    slug: 'confirm-student-tax-slips',
    online: {
      label: 'Find your slips in CRA My Account',
      url: 'https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html',
      note: 'Your university posts the T2202 in its student portal.',
    },
    documents: ['T2202 tuition slip from your school', 'T4 or T4A slips from employers or scholarships'],
    tips: ['Check that the name and SIN on each slip match your records.'],
    sources: [{ title: 'CRA My Account', url: 'https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-individuals/account-individuals.html' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'canada-child-benefit',
    online: {
      label: 'Canada Child Benefit: before you apply',
      url: 'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit-overview/canada-child-benefit-before-you-apply.html',
      note: 'Check eligibility and apply through CRA My Account or the CRA form.',
    },
    documents: [
      'Proof of your immigration status and residence in Canada',
      'Children\'s information (names, birth dates)',
      'Your tax return, and your partner\'s if you have one',
    ],
    tips: ['You must live with the child and be primarily responsible for their care to qualify.', 'Eligibility depends on your status: check the official page.'],
    cost: 'Free to apply',
    sources: [
      { title: 'CCB eligibility (CRA)', url: 'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit-overview/canada-child-benefit-before-you-apply.html' },
    ],
    lastVerified: D,
    verified: true,
  },
  {
    slug: 'research-transit-housing',
    documents: ['Proof of income or study funds', 'Photo ID', 'References, if you have them'],
    tips: ['Compare commute time and rent together before you decide.'],
    sources: [{ title: 'Canada Mortgage and Housing Corporation', url: 'https://www.cmhc-schl.gc.ca' }],
    lastVerified: D,
    verified: false,
  },
  {
    slug: 'build-rental-dossier',
    documents: [
      'Proof of income or an enrolment letter',
      'Photo ID',
      'Landlord or personal references',
      'Credit report if you have one',
    ],
    tips: ['Prepare these before you start viewing so you can apply the same day.'],
    sources: [{ title: 'Residential tenancies (Ontario.ca)', url: 'https://www.ontario.ca/page/renting-ontario-your-rights' }],
    lastVerified: D,
    verified: false,
  },
]

export const guideFor = (slug: string): StepGuideData | undefined => STEP_GUIDES.find((g) => g.slug === slug)
