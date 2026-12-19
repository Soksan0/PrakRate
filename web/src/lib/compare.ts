import type { Channel, Rate } from './data'

const HOUR = 3_600_000
const PP_OFFSET = 7 * HOUR // Phnom Penh is UTC+7, no daylight saving

const WHOLE = new Set(['KHR', 'VND', 'JPY', 'KRW', 'IDR', 'LAK', 'TWD'])
export const decimals = (cur: string) => (WHOLE.has(cur) ? 0 : 2)

/** Round down to what a counter actually hands over (riel to the nearest 100). */
export function roundDown(cur: string, v: number) {
  if (cur === 'KHR') return Math.floor(v / 100 + 1e-9) * 100
  const n = 10 ** decimals(cur)
  return Math.floor(v * n + 1e-7) / n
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

function step(r: Rate, from: string, to: string): (Step & { apply: (v: number) => number }) | null {
  if (r.base === from && r.quote === to && r.buy) { const x = r.buy; return { from, to, rate: x, r, apply: v => v * x } }
  if (r.quote === from && r.base === to && r.sell) { const x = r.sell; return { from, to, rate: x, r, apply: v => v / x } }
  return null
}

export interface Offer {
  provider: string; channel: Channel; steps: Step[]; payout: number; current: boolean; published_at: string
}

/** Best way to change `amount` of `have` into `want` at one bank, on one channel. Never mixes banks. */
export function offer(rates: Rate[], have: string, want: string, amount: number, now: number, holidays: Set<string>): Offer | null {
  if (!(amount > 0) || have === want || !rates.length) return null
  const build = (steps: NonNullable<ReturnType<typeof step>>[]): Offer => {
    let v = amount
    for (const s of steps) v = s.apply(v)
    return {
      provider: rates[0].provider, channel: rates[0].channel,
      steps: steps.map(({ from, to, rate, r }) => ({ from, to, rate, r })),
      payout: roundDown(want, v),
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
