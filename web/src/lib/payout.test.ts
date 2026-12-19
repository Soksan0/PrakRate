import { describe, expect, it } from 'vitest'
import vectors from '../../../tests/vectors.json'
import { classify, compare, payout } from './payout'
import type { Quote } from './types'

const NOW = new Date('2026-12-19T12:00:00Z')
const mk = (o: Partial<Quote> = {}, ageH = 1): Quote => ({
  provider_id: 'p', branch_id: null, base: 'USD', quote: 'KHR', buy: 4000, sell: 4040, txn_type: 'cash',
  collected_at: new Date(NOW.getTime() - ageH * 3_600_000).toISOString(), source: 't', verification: 'demo',
  fee_pct: 0, fee_flat: 0, min_amount: null, max_amount: null, conditions: '', ttl_hours: 24, ...o,
})

describe('shared vectors (same file as Python tests)', () => {
  for (const v of vectors as any[]) {
    it(v.name, () => {
      const [out, reason] = payout(v.quote, v.have, v.want, v.amount)
      expect(out).toBe(v.expect)
      expect(reason).toBe(v.reason ?? '')
    })
  }
})

describe('compare', () => {
  it('ranks by payout in both directions', () => {
    const qs = [mk({ provider_id: 'a', buy: 3990, sell: 4050 }), mk({ provider_id: 'b', buy: 4010, sell: 4030 }), mk({ provider_id: 'c' })]
    expect(compare(qs, 'USD', 'KHR', 100, null, NOW).map(r => r.quote.provider_id)).toEqual(['b', 'c', 'a'])
    expect(compare(qs, 'KHR', 'USD', 400000, null, NOW).map(r => r.quote.provider_id)).toEqual(['b', 'c', 'a'])
  })
  it('never ranks expired or indicative quotes', () => {
    const qs = [mk({ provider_id: 'old', buy: 4100 }, 30), mk({ provider_id: 'ind', buy: 4100, verification: 'indicative' }), mk({ provider_id: 'ok' })]
    const r = compare(qs, 'USD', 'KHR', 100, null, NOW)
    expect(r.filter(x => x.rankable).map(x => x.quote.provider_id)).toEqual(['ok'])
  })
  it('filters by transaction type', () => {
    const qs = [mk({ provider_id: 'cash' }), mk({ provider_id: 'tr', txn_type: 'transfer' })]
    expect(compare(qs, 'USD', 'KHR', 100, 'transfer', NOW).map(r => r.quote.provider_id)).toEqual(['tr'])
  })
  it('freshness boundaries', () => {
    expect(classify(mk({}, 5.9), NOW)).toBe('fresh')
    expect(classify(mk({}, 7), NOW)).toBe('stale')
    expect(classify(mk({}, 24.5), NOW)).toBe('expired')
    expect(classify(mk({ ttl_hours: 12 }, 13), NOW)).toBe('expired')
  })
})
