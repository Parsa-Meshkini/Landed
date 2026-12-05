/** Reading time as a short range, e.g. 3 minutes becomes 2 to 3. */
export function readRange(minutes: number): { from: number; to: number } {
  const to = Math.max(2, minutes)
  return { from: Math.max(1, to - 1), to }
}
