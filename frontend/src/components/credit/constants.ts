import type { ReadinessTier } from '@/types/models'

export const TIERS: ReadinessTier[] = ['NO_FILE', 'THIN_FILE', 'BUILDING', 'CREDIT_READY']
export const CARRIERS = [
  'Rogers', 'Bell', 'Telus', 'Fido', 'Koodo', 'Virgin Plus', 'Freedom', 'Public Mobile', 'Chatr',
] as const
/** $25 to $100 a month, in $25 steps (the backend accepts the whole range; the UI offers steps). */
export const SECURED_STEPS = [2500, 5000, 7500, 10_000]
export const SECURED_PROVIDER = 'Landed Secured Line'
