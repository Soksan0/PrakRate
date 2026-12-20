/** Largest amount the site accepts (a trillion). Anything above shows "Enter a smaller amount". */
export const MAX_AMOUNT = 1e12

/** The most characters (digits and the dot) the box keeps. Longer input is cut, so a huge paste cannot slow the page. */
const MAX_CHARS = 30

/** "1234567" -> "1,234,567", in one pass. */
function group(digits: string): string {
  let out = ''
  for (let end = digits.length; end > 0; end -= 3) out = digits.slice(Math.max(0, end - 3), end) + (out ? ',' + out : '')
  return out
}

/**
 * What the amount box shows: no typed commas, digits grouped in threes, one dot for decimals.
 * A comma someone types is ignored; one that arrives in pasted text is rebuilt by the grouping.
 */
export function formatAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, '').slice(0, MAX_CHARS)
  const dot = cleaned.indexOf('.')
  let whole = dot === -1 ? cleaned : cleaned.slice(0, dot)
  const fraction = dot === -1 ? null : cleaned.slice(dot + 1).replace(/\./g, '')
  whole = whole.replace(/^0+(?=\d)/, '')
  if (whole === '' && fraction !== null) whole = '0'
  return fraction === null ? group(whole) : `${group(whole)}.${fraction}`
}

/** The number behind the box's text; 0 when there is nothing usable yet. */
export function parseAmount(text: string): number {
  const n = Number(text.replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

/**
 * Where the cursor goes after the text is regrouped: where exactly `digitsAfter` digits (or the dot) follow it.
 * Counting from the end keeps the cursor right when a leading "0" is added ("." -> "0.") or commas move.
 */
export function caretAfterFormat(formatted: string, digitsAfter: number): number {
  let pos = formatted.length
  let seen = 0
  while (pos > 0 && seen < digitsAfter) {
    pos--
    if (/[\d.]/.test(formatted[pos])) seen++
  }
  return pos
}

/** The amount from a link's `amount=` text: plain decimals only (old links may carry an exponent). Hex, signs and words are not numbers. */
export function parseAmountParam(text: string | null): number | null {
  if (text == null) return null
  const t = text.trim()
  if (!/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** An amount for a link: plain digits, never an exponent ("1e-7" becomes "0.0000001"). */
export function amountToParam(n: number): string {
  let s = String(n)
  if (/e/i.test(s)) s = n.toFixed(20).replace(/\.?0+$/, '')
  return s
}
