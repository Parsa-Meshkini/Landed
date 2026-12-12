/**
 * Money input that follows the reader's locale (#56).
 *
 * French and Spanish write 12,50 where English writes 12.50, and group thousands with a space or a
 * dot. Typed amounts are parsed with the active locale's decimal mark, and still accept the other
 * mark when it can only be a decimal (one or two digits after it), so "12.50" works in French too.
 * Persian/Arabic-Indic digits and separators are accepted as well.
 */

const EASTERN_DIGITS = /[۰-۹٠-٩]/g

function toLatinDigits(input: string): string {
  return input.replace(EASTERN_DIGITS, (d) => String(d.charCodeAt(0) & 0xf))
}

/** The locale's decimal mark, as "." or ",". */
export function decimalMark(locale: string): '.' | ',' {
  const part = new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === 'decimal')?.value
  return part === ',' ? ',' : '.'
}

/**
 * "12,50" (fr) -> 1250, "1 100,50" (fr) -> 110050, "1.100,50" (es) -> 110050, "1,250.50" (en) -> 125050.
 * Returns null for anything that is not a plain, non-negative amount with at most two decimals.
 */
export function parseAmount(input: string, locale: string): number | null {
  const cleaned = toLatinDigits(input)
    .trim()
    .replace(/٫/g, '.') // Arabic decimal separator
    .replace(/٬/g, ',') // Arabic thousands separator
    .replace(/CAD|CA|C\$|\$/gi, '')
    .replace(/[\s  ']/g, '')
  if (!/^\d[\d.,]*$/.test(cleaned)) return null

  const local = decimalMark(locale)
  const lastSep = Math.max(cleaned.lastIndexOf('.'), cleaned.lastIndexOf(','))
  let whole = cleaned
  let fraction = ''
  if (lastSep !== -1) {
    const mark = cleaned[lastSep]
    const tail = cleaned.slice(lastSep + 1)
    const isDecimal = mark === local ? true : tail.length !== 3
    if (isDecimal) {
      if (!/^\d{1,2}$/.test(tail)) return null
      whole = cleaned.slice(0, lastSep)
      fraction = tail
      // The decimal mark cannot also be the grouping mark: "1,100,50" is ambiguous.
      if (whole.includes(mark)) return null
    }
  }

  const groups = whole.split(/[.,]/)
  if (groups.length > 1) {
    // Grouping must use one mark consistently, in blocks of three: 1.100.000 / 1,100,000.
    const marks = new Set(whole.replace(/\d/g, ''))
    if (marks.size !== 1) return null
    if (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some((g) => !/^\d{3}$/.test(g))) return null
  }

  return Number(groups.join('')) * 100 + Number(fraction.padEnd(2, '0') || 0)
}

/** A value to prefill an amount field with, the way the locale writes it: "1100", "45,50" (fr). */
export function formatAmountInput(cents: number, locale: string): string {
  const digits = cents % 100 === 0 ? 0 : 2
  return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: 2, useGrouping: false }).format(
    cents / 100,
  )
}

/** A placeholder such as "0.00" / "0,00" / "1 000,00" in the active locale. */
export function amountPlaceholder(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)
}
