import type { Channel, Rate } from './data'

const HOUR = 3_600_000
const PP_OFFSET = 7 * HOUR // Phnom Penh is UTC+7, no daylight saving

const WHOLE = new Set(['KHR', 'VND', 'JPY', 'KRW', 'IDR', 'LAK', 'TWD'])
export const decimals = (cur: string) => (WHOLE.has(cur) ? 0 : 2)

/**
 * Money is worked out as exact fractions of whole numbers (BigInt), built from each number's shortest
 * decimal text, so a rate of 33.48 is 3348/100 and not a binary approximation. Floats were off by one
 * smallest unit on large payouts (13,391,999.99 instead of 13,392,000) and a fixed fudge could not fix that.
 */
interface Frac { n: bigint; d: bigint }
function toFrac(x: number): Frac {
  let s = String(x)
  if (/e/i.test(s)) s = x.toFixed(20).replace(/0+$/, '') // very small numbers print with an exponent
  const neg = s.startsWith('-')
  if (neg) s = s.slice(1)
  const [whole, fraction = ''] = s.split('.')
  const n = BigInt(whole + fraction)
  return { n: neg ? -n : n, d: 10n ** BigInt(fraction.length) }
}
const mul = (a: Frac, b: Frac): Frac => ({ n: a.n * b.n, d: a.d * b.d })
const div = (a: Frac, b: Frac): Frac => ({ n: a.n * b.d, d: a.d * b.n })

/** Round an exact amount down to what a counter actually hands over (riel to the nearest 100). */
function floorFrac(cur: string, v: Frac): number {
  if (cur === 'KHR') return Number(v.n / (v.d * 100n)) * 100
  const dp = decimals(cur)
  return Number((v.n * 10n ** BigInt(dp)) / v.d) / 10 ** dp
}

/** Round a number down to what a counter hands over, exactly as written (98.039 dollars is 98.03). */
export function roundDown(cur: string, v: number) {
  return floorFrac(cur, toFrac(v))
}

/** a x b, rounded down for `cur`, with no floating-point error (for example an amount times an official rate). */
export function product(cur: string, a: number, b: number) {
  return floorFrac(cur, mul(toFrac(a), toFrac(b)))
}

const ppDay = (ms: number) => new Date(ms + PP_OFFSET).toISOString().slice(0, 10)
const isWorkday = (day: string, holidays: Set<string>) => {
  const d = new Date(`${day}T00:00:00Z`).getUTCDay()
  return d !== 0 && d !== 6 && !holidays.has(day)
}

/** A rate stays current until noon of the next working day, and for at least 36 hours. */
export function expiresAt(r: Rate, holidays: Set<string>) {
  const published = Date.parse(r.published_at)
  let day = ppDay(published)
  do day = ppDay(Date.parse(`${day}T00:00:00Z`) + 24 * HOUR)
  while (!isWorkday(day, holidays))
  return Math.max(published + 36 * HOUR, Date.parse(`${day}T12:00:00+07:00`))
}

export interface Step { from: string; to: string; rate: number; r: Rate }

function step(r: Rate, from: string, to: string): (Step & { apply: (v: Frac) => Frac }) | null {
  if (r.base === from && r.quote === to && r.buy) { const x = r.buy; const f = toFrac(x); return { from, to, rate: x, r, apply: v => mul(v, f) } }
  if (r.quote === from && r.base === to && r.sell) { const x = r.sell; const f = toFrac(x); return { from, to, rate: x, r, apply: v => div(v, f) } }
  return null
}

export interface Offer {
  provider: string; channel: Channel; steps: Step[]; payout: number; current: boolean; published_at: string
}

/** Best way to change `amount` of `have` into `want` at one bank, on one channel. Never mixes banks. */
export function offer(rates: Rate[], have: string, want: string, amount: number, now: number, holidays: Set<string>): Offer | null {
  if (!(amount > 0) || !Number.isFinite(amount) || have === want || !rates.length) return null
  const build = (steps: NonNullable<ReturnType<typeof step>>[]): Offer => {
    let v = toFrac(amount)
    for (const s of steps) v = s.apply(v)
    return {
      provider: rates[0].provider, channel: rates[0].channel,
      steps: steps.map(({ from, to, rate, r }) => ({ from, to, rate, r })),
      payout: floorFrac(want, v),
      current: steps.every(s => now <= expiresAt(s.r, holidays)),
      published_at: steps.map(s => s.r.published_at).sort()[0],
    }
  }
  for (const r of rates) { const s = step(r, have, want); if (s) return build([s]) }
  let best: Offer | null = null
  for (const via of ['USD', 'KHR']) {
    if (via === have || via === want) continue
    const a = rates.map(r => step(r, have, via)).find(Boolean)
    const b = rates.map(r => step(r, via, want)).find(Boolean)
    if (a && b) { const o = build([a, b]); if (!best || o.payout > best.payout) best = o }
  }
  return best
}

/**
 * Cash rate for every bank; a bank's account (transfer) rate only when it lists no cash rate for this exchange.
 * Current offers are ranked by payout; offers past their expiry are kept apart.
 */
export function compareBanks(rates: Rate[], providers: string[], have: string, want: string, amount: number, now: number, holidays: Set<string>) {
  const ranked: Offer[] = []
  const older: Offer[] = []
  for (const p of providers) {
    const mine = rates.filter(r => r.provider === p)
    const o = offer(mine.filter(r => r.channel === 'cash'), have, want, amount, now, holidays)
      ?? offer(mine.filter(r => r.channel === 'transfer'), have, want, amount, now, holidays)
    if (o) (o.current ? ranked : older).push(o)
  }
  ranked.sort((a, b) => b.payout - a.payout || a.steps.length - b.steps.length || a.provider.localeCompare(b.provider))
  older.sort((a, b) => b.published_at.localeCompare(a.published_at))
  return { ranked, older }
}
