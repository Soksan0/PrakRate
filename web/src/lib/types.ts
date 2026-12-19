export type TxnType = 'cash' | 'transfer'
export type Verification = 'provider_confirmed' | 'auto_authorized' | 'community' | 'indicative' | 'demo'
export type Freshness = 'fresh' | 'stale' | 'expired'

export interface Branch {
  id: string; provider_id: string; name: string; area: string; address: string
  lat: number; lng: number; phone: string; hours: string; verified: boolean
}
export interface Provider {
  id: string; name: string; kind: 'bank' | 'money_changer'; website: string; phone: string; social: string
  currencies: string[]; txn_types: TxnType[]; licence_note: string; description: string; branches: Branch[]
}
export interface Quote {
  provider_id: string; branch_id: string | null; base: string; quote: string; buy: number; sell: number
  txn_type: TxnType; collected_at: string; source: string; verification: Verification
  fee_pct: number; fee_flat: number; min_amount: number | null; max_amount: number | null
  conditions: string; ttl_hours: number
}
export interface AdapterRun { adapter: string; ran_at: string; ok: number; quotes: number; error: string }
export interface Meta {
  generated_at: string; demo: boolean; mid_market_source: string; currencies: string[]; pairs: string[]
  adapter_runs: AdapterRun[]
}
/** key "pid|BASE/QUOTE|txn" -> [iso, buy, sell][] */
export type History = Record<string, [string, number, number][]>
/** key "BASE/QUOTE" -> { mid?: [day, rate][], nbc?: [day, rate][] } */
export type Reference = Record<string, { mid?: [string, number][]; nbc?: [string, number][] }>

export interface Dataset {
  meta: Meta; providers: Provider[]; quotes: Quote[]; history: History; reference: Reference
}
