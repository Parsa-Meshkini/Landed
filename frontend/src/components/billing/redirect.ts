/** Full-page navigation to Stripe (or the in-app mock URL). Isolated so tests can replace it. */
export function redirectTo(url: string) {
  window.location.assign(url)
}
