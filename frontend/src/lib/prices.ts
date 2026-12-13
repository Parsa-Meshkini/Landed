/** Plan prices in CAD cents. Keep in step with the backend's Stripe prices. */
export const PLAN_PRICE_CENTS = {
  free: 0,
  plus: 599,
  campus: 10_000,
} as const
