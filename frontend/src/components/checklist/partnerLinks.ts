export type PartnerCategory = 'BANK' | 'TELECOM' | 'LANDLORD'

const BY_SLUG: Record<string, PartnerCategory> = {
  'open-chequing-account': 'BANK',
  'apply-first-credit-card': 'BANK',
  'get-phone-plan': 'TELECOM',
  'research-transit-housing': 'LANDLORD',
  'learn-tenant-rights': 'LANDLORD',
  'build-rental-dossier': 'LANDLORD',
}

/** Which partner directory (if any) is useful for a checklist item. */
export function partnerCategoryFor(slug: string): PartnerCategory | null {
  return BY_SLUG[slug] ?? null
}
