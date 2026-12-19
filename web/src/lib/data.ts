import { useEffect, useState } from 'react'

export type Channel = 'cash' | 'transfer'

export interface Rate {
  provider: string; base: string; quote: string; channel: Channel
  buy: number | null; sell: number | null
  published_at: string; has_time: boolean; source_url: string
}
export interface Provider {
  id: string; name: string; kind: string; listing: 'public' | 'link' | 'none'
  website: string; rates_page: string; branches_page: string; phone: string; notes: string
  head_office: { address: string; address_source: string } | null
}
export interface Source { id: string; name: string; url: string; read_at: string; ok: boolean; count: number; note: string }
export interface Meta {
  generated_at: string; currencies: string[]; holidays: string[]
  sources: Source[]; not_included: { name: string; why: string }[]
}
/** NBC official rates, as units of each currency per 1 USD */
export interface Reference {
  source_url: string; latest_day: string; latest: Record<string, number>; history: Record<string, Record<string, number>>
}
/** key "provider|BASE/QUOTE|channel" -> [published_at, buy, sell, has_time, source_url][] */
export type History = Record<string, [string, string | null, string | null, boolean, string][]>
export interface Contact { kind: string; label: string; url: string }
export interface Changer {
  id: string; brand: string; name: string; kind: string; area: string; address: string; address_verified: boolean
  maps_query: string; contacts: Contact[]
}
export interface Dataset { meta: Meta; providers: Provider[]; rates: Rate[]; reference: Reference; history: History }

const get = <T,>(name: string): Promise<T> =>
  fetch(`./data/${name}.json`, { cache: 'no-cache' }).then(r => {
    if (!r.ok) throw new Error(`${name}.json answered ${r.status}`)
    return r.json()
  })

function useJson<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { load().then(setData, e => setError(String(e))) }, [load])
  return { data, error }
}

let rates: Promise<Dataset> | null = null
const loadRates = () => (rates ??= Promise.all([
  get<Meta>('meta'), get<Provider[]>('providers'), get<Rate[]>('rates'), get<Reference>('reference'),
  get<{ rates: History }>('history'),
]).then(([meta, providers, rs, reference, history]) => ({
  meta, providers, reference, history: history.rates,
  // the pipeline writes rates as strings so no precision is lost on the way
  rates: rs.map(r => ({ ...r, buy: r.buy == null ? null : Number(r.buy), sell: r.sell == null ? null : Number(r.sell) })),
})).catch(e => { rates = null; throw e }))

let changers: Promise<Changer[]> | null = null
const loadChangers = () => (changers ??= get<{ changers: Changer[] }>('changers')
  .then(d => d.changers).catch(e => { changers = null; throw e }))

export const useRates = () => useJson(loadRates)
export const useChangers = () => useJson(loadChangers)
