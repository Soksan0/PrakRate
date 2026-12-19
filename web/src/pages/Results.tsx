import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ResultCard from '../components/ResultCard'
import SearchBar, { parseQuery, toQuery } from '../components/SearchBar'
import { Info } from '../components/Icons'
import { latestRef, useDataset } from '../lib/data'
import { dateTime, money, rate } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { compare, pairKey, referencePayout } from '../lib/payout'

type Sort = 'best' | 'fresh'
type Kind = 'all' | 'bank' | 'money_changer'

export function Loading() {
  const { t } = useI18n()
  return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-slate-500" role="status">{t('loading')}</div>
}
export function LoadError({ error }: { error: string }) {
  const { t } = useI18n()
  return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-rose-700" role="alert">{t('loadError')} <code className="text-xs">{error}</code></div>
}

export default function Results() {
  const { t, lang } = useI18n()
  const { data, error } = useDataset()
  const [params] = useSearchParams()
  const s = parseQuery(params)
  const [sort, setSort] = useState<Sort>('best')
  const [kind, setKind] = useState<Kind>('all')
  const now = useMemo(() => new Date(), [data])

  const view = useMemo(() => {
    if (!data) return null
    const pair = pairKey(data.meta.pairs, s.have, s.want)
    const provById = Object.fromEntries(data.providers.map(p => [p.id, p]))
    const all = pair ? compare(data.quotes, s.have, s.want, s.amount, s.type === 'any' ? null : s.type, now) : []
    const filtered = all.filter(r => kind === 'all' || provById[r.quote.provider_id]?.kind === kind)
    let ranked = filtered.filter(r => r.rankable)
    if (sort === 'fresh') ranked = [...ranked].sort((a, b) => b.quote.collected_at.localeCompare(a.quote.collected_at))
    const others = filtered.filter(r => !r.rankable)
    const best = filtered.find(r => r.rankable)?.payout ?? null
    const midR = pair && latestRef(data.reference, pair.base, pair.quote, 'mid')
    const nbcR = pair && latestRef(data.reference, pair.base, pair.quote, 'nbc')
    const mid = midR ? referencePayout(midR.rate, pair!.base, s.have, s.want, s.amount) : null
    const nbc = nbcR ? referencePayout(nbcR.rate, pair!.base, s.have, s.want, s.amount) : null
    const allExpired = all.length > 0 && all.every(r => r.freshness === 'expired')
    return { pair, provById, ranked, others, best, mid, nbc, midR, nbcR, allExpired }
  }, [data, s.have, s.want, s.amount, s.type, kind, sort, now])

  if (error) return <LoadError error={error} />
  if (!data || !view) return <Loading />
  const q = toQuery(s)

  return (
    <div>
      <div className="md:sticky md:top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-3"><SearchBar initial={s} pairs={data.meta.pairs} compact /></div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="order-2 lg:order-1 space-y-4 lg:sticky lg:top-40 lg:self-start">
          <section className="card p-4">
            <h2 className="text-sm font-semibold mb-2">{t('providerType')}</h2>
            <div className="flex flex-wrap gap-2 lg:flex-col">
              {(['all', 'bank', 'money_changer'] as Kind[]).map(k => (
                <label key={k} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="accent-brand-600" />
                  {t(k === 'all' ? 'allTypes' : k === 'bank' ? 'bank' : 'changer')}
                </label>
              ))}
            </div>
          </section>
          {view.pair && (view.mid != null || view.nbc != null) && (
            <section className="card p-4 text-sm space-y-2">
              <h2 className="font-semibold">{t('reference')}</h2>
              {view.midR && <RefRow label={t('midMarket')} r={view.midR.rate} payout={view.mid!} base={view.pair.base} quote={view.pair.quote} want={s.want} />}
              {view.nbcR && <RefRow label={t('nbcRef')} r={view.nbcR.rate} payout={view.nbc!} base={view.pair.base} quote={view.pair.quote} want={s.want} />}
              <p className="text-xs text-slate-500 flex gap-1.5"><Info className="size-3.5 shrink-0 mt-0.5" />{t('referenceNote')}</p>
            </section>
          )}
        </aside>

        <section aria-live="polite" className="order-1 lg:order-2 min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg font-bold">
              {money(s.amount, s.have)} {s.have} → {s.want}
              <span className="ml-2 text-sm font-normal text-slate-500">{view.ranked.length} {t('results')}</span>
            </h1>
            <div className="inline-flex rounded-xl bg-slate-200/70 p-1" role="group" aria-label="Sort">
              {(['best', 'fresh'] as Sort[]).map(k => (
                <button key={k} className="seg" aria-pressed={sort === k} onClick={() => setSort(k)}>{t(k === 'best' ? 'sortBest' : 'sortFresh')}</button>
              ))}
            </div>
          </div>

          {view.allExpired && <p className="card mb-4 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{t('allExpired')} {dateTime(data.meta.generated_at, lang)}.</p>}
          {!view.pair && <p className="card p-6 text-slate-600">{t('noPair')}</p>}
          {view.pair && view.ranked.length === 0 && !view.allExpired && <p className="card p-6 text-slate-600">{t('noResults')}</p>}

          <ol className="space-y-3">
            {view.ranked.map(r => (
              <li key={`${r.quote.provider_id}-${r.quote.txn_type}`}>
                <ResultCard r={r} provider={view.provById[r.quote.provider_id]} have={s.have} want={s.want}
                  best={view.best} mid={view.mid} now={now} href={`/provider/${r.quote.provider_id}?${q}`} />
              </li>
            ))}
          </ol>

          {view.others.length > 0 && (
            <details className="mt-8 group">
              <summary className="cursor-pointer select-none text-sm font-semibold text-slate-700 hover:text-ink">
                {t('notRanked')} ({view.others.length})
              </summary>
              <p className="mt-1 mb-3 text-sm text-slate-500">{t('notRankedWhy')}</p>
              <ul className="space-y-3">
                {view.others.map(r => (
                  <li key={`${r.quote.provider_id}-${r.quote.txn_type}`}>
                    <ResultCard r={r} provider={view.provById[r.quote.provider_id]} have={s.have} want={s.want}
                      best={view.best} mid={view.mid} now={now} href={`/provider/${r.quote.provider_id}?${q}`} />
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="mt-6 text-xs text-slate-400">{t('generated')}: {dateTime(data.meta.generated_at, lang)} (Phnom Penh)</p>
        </section>
      </div>
    </div>
  )
}

function RefRow({ label, r, payout, base, quote, want }: { label: string; r: number; payout: number; base: string; quote: string; want: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <div>
        <p className="text-slate-600">{label}</p>
        <p className="text-xs text-slate-400 tabular">1 {base} = {rate(r)} {quote}</p>
      </div>
      <p className="font-semibold tabular text-right">{money(payout, want)} <span className="text-xs text-slate-500">{want}</span></p>
    </div>
  )
}
