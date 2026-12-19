// TS port of core/compare.py. Keep both in sync; tests/vectors.json checks both.
import type { Freshness, Quote, TxnType, Verification } from './types'

export const FRESH_HOURS = 6
const RANKABLE: Verification[] = ['provider_confirmed', 'auto_authorized', 'community', 'demo']

export type Reason = '' | 'invalid_amount' | 'below_minimum' | 'above_maximum' | 'fees_exceed_amount'
  | 'pair_mismatch' | 'expired' | 'indicative_only'

export interface Result {
  quote: Quote
  payout: number | null
  effectiveRate: number | null
  freshness: Freshness
  rankable: boolean
  reason: Reason
}

/** Half-up rounding without binary float surprises. */
export function roundTo(value: number, places: number): number {
  return Number(Math.round(Number(`${value}e${places}`)) + `e-${places}`)
}
export const decimalsFor = (cur: string) => (cur === 'KHR' || cur === 'VND' ? 0 : 2)
export const roundFor = (cur: string, v: number) => roundTo(v, decimalsFor(cur))

type QuoteLike = Pick<Quote, 'base' | 'quote' | 'buy' | 'sell'> & Partial<Pick<Quote, 'fee_pct' | 'fee_flat' | 'min_amount' | 'max_amount'>>

export function payout(q: QuoteLike, have: string, want: string, amount: number): [number | null, Reason] {
  if (!(amount > 0)) return [null, 'invalid_amount']
  // min/max/fee_flat are in BASE currency units.
  const baseEquiv = have === q.base ? amount : amount / q.sell
  if (q.min_amount != null && baseEquiv < q.min_amount) return [null, 'below_minimum']
  if (q.max_amount != null && baseEquiv > q.max_amount) return [null, 'above_maximum']
  const flat = have === q.base ? (q.fee_flat ?? 0) : (q.fee_flat ?? 0) * q.sell
  const net = amount * (1 - (q.fee_pct ?? 0) / 100) - flat
  if (net <= 0) return [null, 'fees_exceed_amount']
  let out: number
  if (have === q.base && want === q.quote) out = net * q.buy        // customer sells BASE: provider BUYS
  else if (have === q.quote && want === q.base) out = net / q.sell  // customer buys BASE: provider SELLS
  else return [null, 'pair_mismatch']
  return [roundFor(want, out), '']
}

export function ageHours(q: Pick<Quote, 'collected_at'>, now: Date): number {
  return Math.max(0, (now.getTime() - new Date(q.collected_at).getTime()) / 3_600_000)
}

export function classify(q: Pick<Quote, 'collected_at' | 'ttl_hours'>, now: Date): Freshness {
  const a = ageHours(q, now)
  if (a > q.ttl_hours) return 'expired'
  if (a > FRESH_HOURS) return 'stale'
  return 'fresh'
}

export function compare(quotes: Quote[], have: string, want: string, amount: number,
  txn: TxnType | null, now: Date): Result[] {
  const ranked: Result[] = []
  const other: Result[] = []
  for (const q of quotes) {
    const pair = new Set([q.base, q.quote])
    if (pair.size !== 2 || !pair.has(have) || !pair.has(want)) continue
    if (txn && q.txn_type !== txn) continue
    const freshness = classify(q, now)
    let [out, reason] = payout(q, have, want, amount)
    if (freshness === 'expired') reason = reason || 'expired'
    else if (!RANKABLE.includes(q.verification)) reason = reason || 'indicative_only'
    const ok = out != null && !reason
    const r: Result = { quote: q, payout: out, effectiveRate: out ? out / amount : null, freshness, rankable: ok, reason }
    ;(ok ? ranked : other).push(r)
  }
  ranked.sort((a, b) => b.payout! - a.payout! || a.quote.provider_id.localeCompare(b.quote.provider_id))
  return [...ranked, ...other]
}

/** Find the direct pair key for two currencies, or null if unsupported. */
export function pairKey(pairs: string[], a: string, b: string): { base: string; quote: string } | null {
  for (const p of pairs) {
    const [base, quote] = p.split('/')
    if ((base === a && quote === b) || (base === b && quote === a)) return { base, quote }
  }
  return null
}

/** Payout at a reference (mid/NBC) rate quoted as QUOTE per 1 BASE. No spread, no fees. */
export function referencePayout(rate: number, base: string, have: string, want: string, amount: number): number {
  return roundFor(want, have === base ? amount * rate : amount / rate)
}
