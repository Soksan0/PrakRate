/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compareBanks } from './compare'
import type { Rate } from './data'

/**
 * Independent check of the ranking maths. It recomputes every payout with whole-number
 * fractions (BigInt), so there is no floating-point error and no rounding fudge, and compares the
 * result with compare.ts for every currency pair, several amounts and three points in time.
 */
const dir = new URL('../../e2e/fixtures/data/', import.meta.url)
const read = (n: string) => JSON.parse(readFileSync(new URL(n, dir), 'utf8'))
type Raw = { provider: string; base: string; quote: string; channel: 'cash' | 'transfer'; buy: string | null; sell: string | null; published_at: string }
const raw: Raw[] = read('rates.json')
const meta = read('meta.json') as { currencies: string[]; holidays: string[] }
const providers = ['acleda', 'canadia', 'ftb', 'kbprasac', 'sacombank']
const holidays = new Set(meta.holidays)
const rates: Rate[] = raw.map(r => ({ ...r, buy: r.buy == null ? null : Number(r.buy), sell: r.sell == null ? null : Number(r.sell), has_time: true, source_url: '' }))

type Frac = { n: bigint; d: bigint }
const dec = (s: string): Frac => { const [i, f = ''] = s.split('.'); return { n: BigInt(i + f), d: 10n ** BigInt(f.length) } }
const mul = (a: Frac, b: Frac): Frac => ({ n: a.n * b.n, d: a.d * b.d })
const div = (a: Frac, b: Frac): Frac => ({ n: a.n * b.d, d: a.d * b.n })
const WHOLE = new Set(['KHR', 'VND', 'JPY', 'KRW', 'IDR', 'LAK', 'TWD'])
const floorTo = (v: Frac, cur: string): number => {
  if (cur === 'KHR') return Number(v.n / (v.d * 100n)) * 100
  const dp = WHOLE.has(cur) ? 0 : 2
  return Number((v.n * 10n ** BigInt(dp)) / v.d) / 10 ** dp
}

const ppDay = (ms: number) => new Date(ms + 7 * 3_600_000).toISOString().slice(0, 10)
function expiry(published: string) {
  const p = Date.parse(published)
  let t = Date.parse(`${ppDay(p)}T00:00:00Z`)
  let day: string
  do { t += 86_400_000; day = new Date(t).toISOString().slice(0, 10) }
  while ([0, 6].includes(new Date(t).getUTCDay()) || holidays.has(day))
  return Math.max(p + 36 * 3_600_000, Date.parse(`${day}T12:00:00+07:00`))
}

function hop(rows: Raw[], from: string, to: string, v: Frac): { v: Frac; row: Raw } | null {
  for (const r of rows) {
    if (r.base === from && r.quote === to && r.buy && Number(r.buy)) return { v: mul(v, dec(r.buy)), row: r }
    if (r.base === to && r.quote === from && r.sell && Number(r.sell)) return { v: div(v, dec(r.sell)), row: r }
  }
  return null
}
function exactOffer(rows: Raw[], have: string, want: string, amount: string) {
  if (!rows.length || have === want) return null
  const start = dec(amount)
  const direct = hop(rows, have, want, start)
  if (direct) return { payout: floorTo(direct.v, want), steps: 1, rows: [direct.row] }
  let best: { payout: number; steps: number; rows: Raw[] } | null = null
  for (const via of ['USD', 'KHR']) {
    if (via === have || via === want) continue
    const a = hop(rows, have, via, start)
    const b = a && hop(rows, via, want, a.v)
    if (a && b) {
      const payout = floorTo(b.v, want)
      if (!best || payout > best.payout) best = { payout, steps: 2, rows: [a.row, b.row] }
    }
  }
  return best
}

function expected(have: string, want: string, amount: string, now: number) {
  const ranked: { provider: string; payout: number; steps: number; channel: string }[] = []
  const older: string[] = []
  for (const p of providers) {
    const mine = raw.filter(r => r.provider === p)
    const channel = exactOffer(mine.filter(r => r.channel === 'cash'), have, want, amount) ? 'cash' : 'transfer'
    const o = exactOffer(mine.filter(r => r.channel === channel), have, want, amount)
    if (!o) continue
    if (o.rows.every(r => now <= expiry(r.published_at))) ranked.push({ provider: p, payout: o.payout, steps: o.steps, channel })
    else older.push(p)
  }
  ranked.sort((a, b) => b.payout - a.payout || a.steps - b.steps || a.provider.localeCompare(b.provider))
  return { ranked, older: older.sort() }
}

const NOWS = {
  'Saturday morning (everything current)': Date.parse('2026-12-19T10:00:00+07:00'),
  'Monday 1 pm (Friday rates expired)': Date.parse('2026-12-21T13:00:00+07:00'),
  'Tuesday 1 pm (all expired)': Date.parse('2026-12-22T13:00:00+07:00'),
}
const SMALL = ['1', '37', '1234.56']
const BIG = ['400000']

function mismatchesFor(amounts: string[], now: number) {
  const mismatches: string[] = []
  let checked = 0
  for (const have of meta.currencies) for (const want of meta.currencies) {
    if (have === want) continue
    for (const amount of amounts) {
      const exp = expected(have, want, amount, now)
      const got = compareBanks(rates, providers, have, want, Number(amount), now, holidays)
      const gotRanked = got.ranked.map(o => ({ provider: o.provider, payout: o.payout, steps: o.steps.length, channel: o.channel }))
      const gotOlder = got.older.map(o => o.provider).sort()
      checked++
      if (JSON.stringify(gotRanked) !== JSON.stringify(exp.ranked) || JSON.stringify(gotOlder) !== JSON.stringify(exp.older)) {
        mismatches.push(`${amount} ${have}->${want}: app ${JSON.stringify(gotRanked)} older ${gotOlder} | exact ${JSON.stringify(exp.ranked)} older ${exp.older}`)
      }
    }
  }
  return { mismatches, checked }
}

describe('compareBanks equals exact arithmetic', () => {
  for (const [label, now] of Object.entries(NOWS)) {
    it(`every pair, ordinary amounts, ${label}`, () => {
      const { mismatches, checked } = mismatchesFor(SMALL, now)
      expect(checked).toBeGreaterThan(700)
      expect(mismatches.slice(0, 5), `${mismatches.length} of ${checked} differ`).toEqual([])
    })
  }
  // Floating-point payouts used to come out one smallest unit short at large amounts (13,391,999.99 instead of 13,392,000).
  it('every pair, 400,000 of the currency you hand over', () => {
    const { mismatches, checked } = mismatchesFor(BIG, NOWS['Saturday morning (everything current)'])
    expect(checked).toBeGreaterThan(200)
    expect(mismatches).toEqual([])
  })
})
