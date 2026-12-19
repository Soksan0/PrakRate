/** Live phone lookup through the Google Places API. Nothing from Google is saved: results stay in
 *  memory for the visit only, because Google's terms don't allow keeping its data. The key is a
 *  browser key restricted to this site's address, so it is safe to ship; without it the feature is off. */
import { shopName } from './format'

const KEY = import.meta.env.VITE_GOOGLE_PLACES_KEY as string | undefined
export const lookupEnabled = Boolean(KEY)

export interface Found { phone: string; tel: string; mapsUrl: string }
type Place = {
  displayName?: { text?: string }; formattedAddress?: string
  nationalPhoneNumber?: string; internationalPhoneNumber?: string; googleMapsUri?: string
}

const words = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)
    .filter(w => w.length > 1 && !['the', 'and', 'bank', 'phnom', 'penh', 'cambodia', 'exchange', 'money', 'currency', 'st', 'street'].includes(w))

/** Takes a result only when its name shares a distinctive word with the shop and it is in Phnom Penh,
 *  so a number for a different shop never lands on the call button. */
export function sameShop(c: { name: string; address: string }, p: Place): boolean {
  if (!p.displayName?.text || !(p.nationalPhoneNumber || p.internationalPhoneNumber)) return false
  if (!/phnom penh|ភ្នំពេញ/i.test(p.formattedAddress ?? '')) return false
  const mine = new Set(words(shopName(c.name)))
  const theirs = words(p.displayName.text)
  if (!mine.size || !theirs.length) return false
  const shared = theirs.filter(w => mine.has(w))
  return shared.length >= Math.min(2, mine.size, theirs.length)
}

const done = new Map<string, Promise<Found | null>>()

export function findPhone(c: { id: string; name: string; address: string; maps_query: string }): Promise<Found | null> {
  if (!KEY) return Promise.resolve(null)
  let p = done.get(c.id)
  if (!p) {
    p = fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY,
        'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.googleMapsUri',
      },
      body: JSON.stringify({ textQuery: c.maps_query, regionCode: 'KH', maxResultCount: 3 }),
    }).then(async r => {
      if (!r.ok) throw new Error(`Places answered ${r.status}`)
      const hit = ((await r.json()).places as Place[] | undefined)?.find(x => sameShop(c, x))
      if (!hit) return null
      const phone = hit.nationalPhoneNumber ?? hit.internationalPhoneNumber!
      return { phone, tel: `tel:${(hit.internationalPhoneNumber ?? phone).replace(/[^\d+]/g, '')}`, mapsUrl: hit.googleMapsUri ?? '' }
    })
    p.catch(() => done.delete(c.id)) // a failed lookup can be tried again
    done.set(c.id, p)
  }
  return p
}
