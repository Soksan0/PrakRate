import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { FreshnessChip, ProviderAvatar, VerificationBadge } from '../components/Badges'
import HistoryChart, { SERIES_COLORS, type Series } from '../components/HistoryChart'
import { ArrowLeft, Clock, External, Globe, Info, MapPin } from '../components/Icons'
import { parseQuery, toQuery } from '../components/SearchBar'
import { latestRef, useDataset } from '../lib/data'
import { dateTime, money, pct, rate, relTime } from '../lib/format'
import { useI18n, type Key } from '../lib/i18n'
import { classify, compare, pairKey, referencePayout } from '../lib/payout'
import type { TxnType } from '../lib/types'
import { LoadError, Loading } from './Results'

const RANGES = { d7: 7, d30: 30, d60: 60 } as const

export default function ProviderPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const s = parseQuery(params)
  const { t, lang } = useI18n()
  const { data, error } = useDataset()
  const now = useMemo(() => new Date(), [data])

  const provider = data?.providers.find(p => p.id === id)
  const myQuotes = useMemo(() => (data && provider ? data.quotes.filter(q => q.provider_id === provider.id) : []), [data, provider])
  const pairs = useMemo(() => [...new Set(myQuotes.map(q => `${q.base}/${q.quote}`))], [myQuotes])
  const searchPair = data ? pairKey(data.meta.pairs, s.have, s.want) : null
  const defaultPair = searchPair && pairs.includes(`${searchPair.base}/${searchPair.quote}`) ? `${searchPair.base}/${searchPair.quote}` : pairs[0]

  const [pairSel, setPair] = useState<string | null>(null)
  const pair = pairSel ?? defaultPair
  const [sideSel, setSide] = useState<'buy' | 'sell' | null>(null)
  const side = sideSel ?? (searchPair && s.have === searchPair.base ? 'buy' : 'sell')
  const [txnSel, setTxn] = useState<TxnType | null>(null)
  const txn: TxnType = txnSel ?? (s.type === 'transfer' && provider?.txn_types.includes('transfer') ? 'transfer' : 'cash')
  const [range, setRange] = useState<keyof typeof RANGES>('d30')
  const [branchId, setBranch] = useState<string | null>(null)

  if (error) return <LoadError error={error} />
  if (!data) return <Loading />
  if (!provider) return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-slate-600">Provider not found. <Link className="underline" to="/">{t('home')}</Link></div>

  const mine = searchPair ? compare(myQuotes, s.have, s.want, s.amount, s.type === 'any' ? null : s.type, now) : []
  const mineBest = mine[0]
  const midR = searchPair && latestRef(data.reference, searchPair.base, searchPair.quote, 'mid')
  const nbcR = searchPair && latestRef(data.reference, searchPair.base, searchPair.quote, 'nbc')
  const midPay = midR ? referencePayout(midR.rate, searchPair!.base, s.have, s.want, s.amount) : null
  const nbcPay = nbcR ? referencePayout(nbcR.rate, searchPair!.base, s.have, s.want, s.amount) : null

  // history series
  const [base, quote] = (pair ?? 'USD/KHR').split('/')
  const cutoff = now.getTime() - RANGES[range] * 86_400_000
  const hist = data.history[`${provider.id}|${pair}|${txn}`] ?? []
  const ref = data.reference[pair ?? ''] ?? {}
  const toPts = (rows: [string, number][]) => rows.map(([d, v]) => ({ t: Date.parse(`${d}T02:00:00Z`), v })).filter(p => p.t >= cutoff)
  const series: Series[] = [
    { id: 'p', label: `${provider.name} · ${t(side === 'buy' ? 'buy' : 'sell')}`, color: SERIES_COLORS.provider,
      points: hist.map(([iso, b, se]) => ({ t: Date.parse(iso), v: side === 'buy' ? b : se })).filter(p => p.t >= cutoff) },
    ...(ref.nbc ? [{ id: 'nbc', label: t('nbcRef'), color: SERIES_COLORS.nbc, dash: '6 4', points: toPts(ref.nbc) }] : []),
    ...(ref.mid ? [{ id: 'mid', label: t('midMarket'), color: SERIES_COLORS.mid, dash: '2 4', points: toPts(ref.mid) }] : []),
  ]

  const branch = provider.branches.find(b => b.id === branchId) ?? provider.branches[0]
  const backHref = `/compare?${toQuery(s)}`

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link to={backHref} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
        <ArrowLeft className="size-4" />{t('back')}
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6 min-w-0">
          <header className="card p-5 flex gap-4">
            <ProviderAvatar name={provider.name} kind={provider.kind} size="lg" />
            <div className="min-w-0 space-y-2">
              <h1 className="text-2xl font-extrabold tracking-tight">{provider.name}</h1>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                <span>{t(provider.kind === 'bank' ? 'bank' : 'changer')}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="size-4" />{provider.branches.length} {t(provider.branches.length === 1 ? 'branch' : 'branchesN')}</span>
                <span>{t('currencies')}: {provider.currencies.join(', ')}</span>
                {provider.website && <a href={provider.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline"><Globe className="size-4" />{t('website')}<External className="size-3.5" /></a>}
              </p>
              <p className="text-sm text-slate-500">{provider.description}</p>
            </div>
          </header>

          <section className="card p-5" aria-labelledby="hist-h">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="hist-h" className="text-lg font-bold">{t('priceHistory')}</h2>
              <div className="flex flex-wrap gap-2">
                <select aria-label={t('pair')} value={pair} onChange={e => setPair(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium">
                  {pairs.map(p => <option key={p}>{p}</option>)}
                </select>
                <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group">
                  {(['buy', 'sell'] as const).map(k => <button key={k} className="seg" aria-pressed={side === k} onClick={() => setSide(k)} title={t(k === 'buy' ? 'buyHelp' : 'sellHelp')}>{t(k)}</button>)}
                </div>
                {provider.txn_types.length > 1 && (
                  <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group">
                    {provider.txn_types.map(k => <button key={k} className="seg" aria-pressed={txn === k} onClick={() => setTxn(k)}>{t(k)}</button>)}
                  </div>
                )}
                <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label={t('range')}>
                  {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map(k => <button key={k} className="seg" aria-pressed={range === k} onClick={() => setRange(k)}>{t(k)}</button>)}
                </div>
              </div>
            </div>
            <HistoryChart series={series} caption={`${quote} ${t('perUnit')} 1 ${base}. ${t('referenceNote')}`} />
          </section>

          <section className="card p-5" aria-labelledby="rates-h">
            <h2 id="rates-h" className="mb-3 text-lg font-bold">{t('allRates')}</h2>
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full min-w-[560px] text-sm tabular">
                <thead className="text-left text-xs text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-3">{t('pair')}</th><th className="py-2 pr-3">{t('txnType')}</th>
                    <th className="py-2 pr-3 text-right" title={t('buyHelp')}>{t('buy')}</th>
                    <th className="py-2 pr-3 text-right" title={t('sellHelp')}>{t('sell')}</th>
                    <th className="py-2 pr-3 text-right" title={t('spreadHelp')}>{t('spread')}</th>
                    <th className="py-2">{t('updated')}</th>
                  </tr>
                </thead>
                <tbody>
                  {myQuotes.map(q => {
                    const f = classify(q, now)
                    return (
                      <tr key={`${q.base}${q.quote}${q.txn_type}`} className={`border-b border-slate-100 ${f === 'expired' ? 'text-slate-400' : ''}`}>
                        <td className="py-2 pr-3 font-semibold">{q.base}/{q.quote}</td>
                        <td className="py-2 pr-3">{t(q.txn_type)}</td>
                        <td className="py-2 pr-3 text-right">{rate(q.buy)}</td>
                        <td className="py-2 pr-3 text-right">{rate(q.sell)}</td>
                        <td className="py-2 pr-3 text-right">{((q.sell / q.buy - 1) * 100).toFixed(2)}%</td>
                        <td className="py-2"><span className={f === 'fresh' ? 'text-emerald-700' : f === 'stale' ? 'text-amber-700' : ''}>{t(f)}</span> · {relTime(q.collected_at, now, lang)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card overflow-hidden" aria-labelledby="loc-h">
            <h2 id="loc-h" className="px-5 pt-5 text-lg font-bold">{t('locations')}</h2>
            <div className="grid md:grid-cols-[260px_1fr]">
              <ul className="p-3 space-y-1 md:max-h-[340px] md:overflow-auto">
                {provider.branches.map(b => (
                  <li key={b.id}>
                    <button onClick={() => setBranch(b.id)} aria-pressed={branch?.id === b.id}
                      className={`w-full rounded-xl p-3 text-left text-sm transition ${branch?.id === b.id ? 'bg-brand-50 ring-1 ring-brand-500' : 'hover:bg-slate-50'}`}>
                      <p className="font-semibold">{b.name}</p>
                      <p className="text-xs text-slate-500">{b.area}</p>
                    </button>
                  </li>
                ))}
              </ul>
              {branch && (
                <div className="border-t md:border-t-0 md:border-l border-slate-200">
                  <iframe key={branch.id} title={`Map: ${branch.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                    className="block h-64 w-full md:h-[280px] border-0"
                    src={`https://maps.google.com/maps?q=${branch.lat},${branch.lng}&z=16&output=embed`} />
                  <div className="p-4 space-y-2 text-sm">
                    <p className="flex gap-2"><MapPin className="size-4 shrink-0 mt-0.5 text-slate-400" />{branch.address}</p>
                    <p className="flex gap-2"><Clock className="size-4 shrink-0 mt-0.5 text-slate-400" />{branch.hours || '—'}</p>
                    {!branch.verified && <p className="text-xs text-amber-800">{t('approxLocation')}</p>}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a className="btn bg-brand-600 px-3 py-2 text-white hover:bg-brand-700" target="_blank" rel="noopener noreferrer"
                        href={`https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`}>{t('directions')}<External className="size-4" /></a>
                      <a className="btn border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50" target="_blank" rel="noopener noreferrer"
                        href={`https://www.google.com/maps/search/?api=1&query=${branch.lat},${branch.lng}`}>{t('openInMaps')}</a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-slate-500">{t('yourExchange')}</h2>
            <p className="mt-1 font-semibold tabular">{money(s.amount, s.have)} {s.have} → {s.want}</p>
            {mineBest ? (
              <>
                <p className="mt-3 text-xs text-slate-500">{t('youGet')}</p>
                <p className="text-3xl font-extrabold tabular tracking-tight">{mineBest.payout != null ? money(mineBest.payout, s.want) : '—'} <span className="text-base font-semibold text-slate-500">{s.want}</span></p>
                {!mineBest.rankable && mineBest.reason && <p className="mt-1 text-sm font-medium text-amber-800">{t(`r_${mineBest.reason}` as Key)}</p>}
                <p className="mt-2 text-sm text-slate-600 tabular">1 {mineBest.quote.base} = {rate(s.have === mineBest.quote.base ? mineBest.quote.buy : mineBest.quote.sell)} {mineBest.quote.quote} · {t(mineBest.quote.txn_type)}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <FreshnessChip f={mineBest.freshness} iso={mineBest.quote.collected_at} now={now} />
                  <VerificationBadge v={mineBest.quote.verification} />
                </div>
                {mineBest.quote.conditions && <p className="mt-3 text-xs text-slate-500">{mineBest.quote.conditions}</p>}
                <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
                  {midPay != null && <RefLine label={t('midMarket')} pay={midPay} mine={mineBest.payout} want={s.want} />}
                  {nbcPay != null && <RefLine label={t('nbcRef')} pay={nbcPay} mine={mineBest.payout} want={s.want} />}
                </dl>
              </>
            ) : <p className="mt-3 text-sm text-slate-600">{t('noPair')}</p>}
          </section>

          <section className="card p-5 text-sm space-y-2">
            <h2 className="font-semibold">{t('dataQuality')}</h2>
            {mineBest && <>
              <p className="flex justify-between gap-2"><span className="text-slate-500">{t('source')}</span><span className="font-medium">{mineBest.quote.source}</span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-500">{t('collected')}</span><span className="font-medium">{dateTime(mineBest.quote.collected_at, lang)}</span></p>
            </>}
            <p className="flex gap-1.5 text-xs text-slate-500 pt-1"><Info className="size-3.5 shrink-0 mt-0.5" />{t('licenceNote')}</p>
          </section>

          <section className="card p-5 text-sm space-y-1">
            <h2 className="font-semibold">{t('contact')}</h2>
            {provider.website ? <a href={provider.website} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline break-all">{provider.website.replace(/^https?:\/\//, '')}</a> : <p className="text-slate-500">—</p>}
            {provider.phone && <p>{provider.phone}</p>}
          </section>
        </aside>
      </div>
    </div>
  )
}

function RefLine({ label, pay, mine, want }: { label: string; pay: number; mine: number | null; want: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="tabular text-right"><span className="font-medium">{money(pay, want)}</span>
        {mine != null && <span className="ml-1.5 text-xs text-slate-500">({pct(mine / pay - 1)})</span>}</dd>
    </div>
  )
}
