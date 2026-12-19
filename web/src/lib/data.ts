import { useEffect, useState } from 'react'
import type { Dataset } from './types'

let cache: Promise<Dataset> | null = null

export function loadDataset(): Promise<Dataset> {
  if (!cache) {
    const get = (n: string) => fetch(`${import.meta.env.BASE_URL}data/${n}.json`, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(`${n}.json: ${r.status}`)
      return r.json()
    })
    cache = Promise.all(['meta', 'providers', 'quotes', 'history', 'reference'].map(get))
      .then(([meta, providers, quotes, history, reference]) => ({ meta, providers, quotes, history, reference }))
    cache.catch(() => { cache = null })
  }
  return cache
}

export function useDataset() {
  const [data, setData] = useState<Dataset | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { loadDataset().then(setData, e => setError(String(e))) }, [])
  return { data, error }
}

export function latestRef(ref: Dataset['reference'], base: string, quote: string, kind: 'mid' | 'nbc') {
  const s = ref[`${base}/${quote}`]?.[kind]
  return s?.length ? { day: s[s.length - 1][0], rate: s[s.length - 1][1] } : null
}
