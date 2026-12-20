import { describe, expect, it } from 'vitest'
import { compareBanks, expiresAt, offer, roundDown } from './compare'
import type { Rate } from './data'

const rate = (p: Partial<Rate>): Rate => ({
  provider: 'a', base: 'USD', quote: 'KHR', channel: 'cash', buy: 4070, sell: 4083,
  published_at: '2026-12-18T09:00:00+07:00', has_time: true, source_url: '', ...p,
})
const noHolidays = new Set<string>()
const fri = Date.parse('2026-12-18T15:00:00+07:00')

describe('roundDown', () => {
  it('rounds riel down to 100', () => expect(roundDown('KHR', 407_099)).toBe(407_000))
  it('keeps two decimals for dollars', () => expect(roundDown('USD', 98.039)).toBe(98.03))
})

describe('offer', () => {
  it('a large payout is exact, not one unit short', () => {
    // 400,000 x 33.48 is exactly 13,392,000.00; floating point gives 13,391,999.999999998
    expect(offer([rate({ quote: 'THB', buy: 33.48, sell: 33.6 })], 'USD', 'THB', 400_000, fri, noHolidays)?.payout).toBe(13_392_000)
    // two steps (EUR -> USD -> KHR): 400,000 x 1.0421 x 4070.5 = 1,696,747,220 exactly, handed over as 1,696,747,200
    expect(offer([rate({ base: 'EUR', quote: 'USD', buy: 1.0421, sell: 1.1 }), rate({ buy: 4070.5 })], 'EUR', 'KHR', 400_000, fri, noHolidays)?.payout).toBe(1_696_747_200)
  })
  it('refuses an infinite amount instead of throwing', () => {
    expect(offer([rate({})], 'USD', 'KHR', Infinity, fri, noHolidays)).toBeNull()
  })
  it('uses the buy rate when you hand over the base currency', () =>
    expect(offer([rate({})], 'USD', 'KHR', 100, fri, noHolidays)?.payout).toBe(407_000))
  it('uses the sell rate when you take the base currency', () =>
    expect(offer([rate({})], 'KHR', 'USD', 408_300, fri, noHolidays)?.payout).toBe(100))
  it('changes through USD at the same bank when there is no direct rate', () => {
    const o = offer([rate({}), rate({ base: 'THB', quote: 'USD', buy: 0.03, sell: 0.031 })], 'THB', 'KHR', 1000, fri, noHolidays)
    expect(o?.steps.map(s => s.to)).toEqual(['USD', 'KHR'])
    expect(o?.payout).toBe(122_100)
  })
  it('returns nothing for the same currency or a zero amount', () => {
    expect(offer([rate({})], 'USD', 'USD', 100, fri, noHolidays)).toBeNull()
    expect(offer([rate({})], 'USD', 'KHR', 0, fri, noHolidays)).toBeNull()
  })
})

describe('expiresAt', () => {
  it('a Friday rate lasts until Monday noon', () =>
    expect(new Date(expiresAt(rate({}), noHolidays)).toISOString()).toBe('2026-12-21T05:00:00.000Z'))
  it('skips holidays', () =>
    expect(new Date(expiresAt(rate({}), new Set(['2026-12-21']))).toISOString()).toBe('2026-12-22T05:00:00.000Z'))
})

describe('compareBanks', () => {
  const rates = [
    rate({ provider: 'a', buy: 4060 }),
    rate({ provider: 'b', buy: 4070 }),
    rate({ provider: 'c', channel: 'transfer', buy: 4075 }),
    rate({ provider: 'd', buy: 4090, published_at: '2026-12-01T09:00:00+07:00' }),
  ]
  const r = compareBanks(rates, ['a', 'b', 'c', 'd'], 'USD', 'KHR', 100, fri, noHolidays)
  it('ranks current offers by payout, using account rates only as a fallback', () =>
    expect(r.ranked.map(o => `${o.provider}:${o.channel}`)).toEqual(['c:transfer', 'b:cash', 'a:cash']))
  it('keeps expired rates out of the ranking', () => expect(r.older.map(o => o.provider)).toEqual(['d']))
})
