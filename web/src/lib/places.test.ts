import { describe, expect, it } from 'vitest'
import { sameShop } from './places'

const shop = { name: 'Heng Exchange', address: 'Plus code HW99+3PQ, Street 142, Central Market' }
const place = (name: string, addr = 'Street 142, Phnom Penh', phone: string | null = '023 123 456') =>
  ({ displayName: { text: name }, formattedAddress: addr, nationalPhoneNumber: phone ?? undefined })

describe('sameShop', () => {
  it('accepts the same shop and needs a phone number', () => {
    expect(sameShop({ name: 'Cheng Sê Selling All Kinds Of Jewelry', address: '' }, place('Cheng Se Jewelry & Exchange'))).toBe(true)
    expect(sameShop(shop, place('Heng Exchange'))).toBe(true)
    expect(sameShop(shop, place('Heng Exchange', undefined, null))).toBe(false)
  })
  it('rejects another shop, another city or a generic match', () => {
    expect(sameShop(shop, place('Lucky Exchange'))).toBe(false)
    expect(sameShop(shop, place('Heng Exchange', 'Siem Reap'))).toBe(false)
    expect(sameShop({ name: 'Money Exchange', address: '' }, place('Currency Exchange'))).toBe(false)
  })
})
