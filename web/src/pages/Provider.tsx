import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import CountUp from '../components/CountUp'
import HistoryChart, { SERIES_COLORS, type Series } from '../components/HistoryChart'
import { ArrowLeft, External, Globe, MapPin, Navigate, Phone, Search } from '../components/Icons'
import { Loading, LoadError } from '../components/Layout'
import { BankTile, Freshness } from '../components/ResultCard'
import { parseQuery, toQuery } from '../components/SearchBar'
import { compareBanks, expiresAt, product } from '../lib/compare'
import { useRates, type Rate } from '../lib/data'
import { ago, host, mapsDirections, mapsEmbed, mapsSearch, money, amount, nbcRate, pct, rateNum, rateText } from '../lib/format'
import { useI18n } from '../lib/i18n'

const RANGES = { m1: 31, m3: 92, all: 3650 } as const
type Range = keyof typeof RANGES

function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: [T, string][]; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-paper p-1 ring-1 ring-line">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`btn min-w-11 rounded-lg px-3 py-1 text-sm ${value === v ? 'bg-white text-ink shadow-[0_1px_3px_rgb(14_22_48/.15)] ring-1 ring-line' : 'text-ink-3 hover:text-ink'}`}>
          {text}
        </button>
      ))}
    </div>
  )
}

export default function ProviderPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const s = parseQuery(params)
  const { t, lang } = useI18n()
  const { data, error } = useRates()
  const [now] = useState(() => Date.now())
  const [pairSel, setPair] = useState<string | null>(null)
  const [range, setRange] = useState<Range>('m3')

  const p = data?.providers.find(x => x.id === id)
  const mine = useMemo(() => (data && p ? data.rates.filter(r => r.provider === p.id) : []), [data, p])
  const pairs = useMemo(() => [...new Set(mine.map(r => `${r.base}/${r.quote}`))].sort((a, b) =>
    (b === 'USD/KHR' ? 1 : 0) - (a === 'USD/KHR' ? 1 : 0) || a.localeCompare(b)), [mine])

  const view = useMemo(() => {
    if (!data || !p) return null
    const holidays = new Set(data.meta.holidays)
    const listed = data.providers.filter(x => x.listing === 'public').map(x => x.id)
    const { ranked, older } = compareBanks(data.rates, listed, s.have, s.want, s.amount, now, holidays)
    const offer = [...ranked, ...older].find(o => o.provider === p.id) ?? null
    const rank = ranked.findIndex(o => o.provider === p.id) + 1
    const official = nbcRate(data.reference.latest, s.have, s.want)
    const nbc = official ? product(s.want, s.amount, official) : null
    return { offer, rank, total: ranked.length, best: ranked[0]?.payout ?? null, nbc, holidays }
  }, [data, p, s.have, s.want, s.amount, now])

  if (error) return <LoadError />
  if (!data || !view) return data && !p
    ? <div className="mx-auto max-w-6xl px-4 py-24"><p>{t('notFound')}</p><Link to="/" className="btn btn-quiet mt-4 px-4 py-2">PrakRate</Link></div>
    : <Loading />
  if (!p) return null

  // chart: the search's pair if this bank quotes it, else US dollar to riel, else its first pair
  const searchPair = pairs.find(x => x === `${s.have}/${s.want}` || x === `${s.want}/${s.have}`)
  const pair = pairSel ?? searchPair ?? pairs[0]
  const [base, quote] = (pair ?? 'USD/KHR').split('/')
  const cutoff = now - RANGES[range] * 86_400_000
  const channel = data.history[`${p.id}|${pair}|cash`] ? 'cash' : 'transfer'
  const hist = data.history[`${p.id}|${pair}|${channel}`] ?? []
  const pts = (i: 1 | 2) => hist.filter(h => h[i] != null).map(h => ({ t: Date.parse(h[0]), v: Number(h[i]) })).filter(x => x.t >= cutoff)
  const nbcPts = Object.entries(data.reference.history)
    .map(([day, table]) => ({ t: Date.parse(`${day}T12:00:00+07:00`), v: nbcRate(table, base, quote) }))
    .filter((x): x is { t: number; v: number } => x.v != null && x.t >= cutoff)
  const series: Series[] = [
    { id: 'buy', label: t('bankBuys'), color: SERIES_COLORS.buy, points: pts(1) },
    { id: 'sell', label: t('bankSells'), color: SERIES_COLORS.sell, points: pts(2) },
    { id: 'nbc', label: t('nbcLine'), color: SERIES_COLORS.nbc, dash: '6 4', points: nbcPts },
  ].filter(x => x.points.length)

  const place = p.head_office?.address ?? `${p.name}, Phnom Penh`
  const o = view.offer
  const byPair: Record<string, Rate[]> = {}
  for (const r of mine) (byPair[`${r.base}/${r.quote}`] ??= []).push(r)

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link to={`/compare?${toQuery(s)}`} className="btn btn-ghost -ml-2 mb-4 rounded-lg px-2 py-1 text-sm">
        <ArrowLeft className="size-4" />{t('back')}
      </Link>

      <header className="panel flex gap-4 p-5">
        <BankTile id={p.id} name={p.name} size="lg" />
        <div className="min-w-0 space-y-2">
          <h1 className="wide text-2xl font-extrabold tracking-tight sm:text-3xl">{p.name}</h1>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 py-1.5 font-medium text-royal hover:underline"><Globe className="size-4" />{host(p.website)}</a>}
            {p.phone && <a href={`tel:${p.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 py-1.5 font-medium text-royal hover:underline"><Phone className="size-4" />{p.phone}</a>}
          </p>
          {p.notes && <p className="max-w-[70ch] text-sm text-ink-2">{p.notes}</p>}
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_330px]">
        <div className="min-w-0 space-y-6">
          {pairs.length > 0 && (
            <section className="panel p-5" aria-labelledby="hist-h">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 id="hist-h" className="wide text-lg font-bold">{t('rateOverTime')}</h2>
                <div className="flex flex-wrap gap-2">
                  <label className="field flex items-center py-1">
                    <span className="sr-only">{t('pair')}</span>
                    <select value={pair} onChange={e => setPair(e.target.value)} className="cursor-pointer bg-transparent text-sm font-semibold outline-none">
                      {pairs.map(x => <option key={x}>{x}</option>)}
                    </select>
                  </label>
                  <Segmented label="Range" value={range} onChange={setRange} options={[['m1', '1M'], ['m3', '3M'], ['all', lang === 'km' ? 'ទាំងអស់' : 'All']]} />
                </div>
              </div>
              <HistoryChart series={series} caption={`${quote} ${lang === 'km' ? 'ក្នុង' : 'per'} 1 ${base}${channel === 'transfer' ? `, ${t('transfer').toLowerCase()}` : ''}. ${t('historyNote')}`} />
            </section>
          )}

          {pairs.length > 0 && (
            <section className="panel p-5" aria-labelledby="rates-h">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="rates-h" className="wide text-lg font-bold">{t('allRates')}</h2>
                <a href={p.rates_page} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-royal hover:underline">{t('checkSite')}<External className="size-3.5" /></a>
              </div>
              <div className="-mx-5 overflow-x-auto px-5" role="region" aria-label={t('allRates')} tabIndex={0}>
                <table className="num w-full min-w-[520px] text-sm">
                  <thead className="text-left text-xs text-ink-3">
                    <tr className="border-b border-line">
                      <th className="py-2 pr-3 font-medium">{t('pair')}</th>
                      <th className="py-2 pr-3 font-medium" />
                      <th className="py-2 pr-3 text-right font-medium">{t('bankBuys')}</th>
                      <th className="py-2 pr-3 text-right font-medium">{t('bankSells')}</th>
                      <th className="py-2 pr-3 text-right font-medium" title={t('spreadHelp')}>{t('spread')}</th>
                      <th className="py-2 font-medium">{t('updated')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pairs.map(pr => (byPair[pr] ?? []).sort((a, b) => a.channel.localeCompare(b.channel)).map((r, i) => {
                      const current = now <= expiresAt(r, view.holidays)
                      const hit = pr === pair
                      return (
                        <tr key={pr + r.channel} className={`${i === 0 ? 'border-t border-line' : ''} ${hit ? 'bg-sky/60' : ''} ${current ? '' : 'text-ink-3'}`}>
                          <td className="py-2 pr-3 pl-2 font-semibold">{i === 0 ? pr : ''}</td>
                          <td className="py-2 pr-3 text-ink-2">{t(r.channel)}</td>
                          <td className="py-2 pr-3 text-right">{r.buy ? rateNum(r.buy) : '–'}</td>
                          <td className="py-2 pr-3 text-right">{r.sell ? rateNum(r.sell) : '–'}</td>
                          <td className="py-2 pr-3 text-right text-ink-2">{r.buy && r.sell ? `${((r.sell / r.buy - 1) * 100).toFixed(2)}%` : '–'}</td>
                          <td className="py-2 whitespace-nowrap text-ink-2">{ago(r.published_at, now, lang)}</td>
                        </tr>
                      )
                    }))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="panel overflow-hidden" aria-labelledby="loc-h">
            <iframe title={`${t('map')}: ${p.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
              className="block h-64 w-full border-0 bg-sky md:h-80" src={mapsEmbed(place)} />
            <div className="space-y-3 p-5">
              <h2 id="loc-h" className="wide text-lg font-bold">{t('location')}</h2>
              <p className="flex gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-ink-3" />
                {p.head_office ? p.head_office.address : <span className="text-ink-2">{t('noAddress')}</span>}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a className="btn btn-primary px-4 py-2" target="_blank" rel="noreferrer" href={mapsDirections(place)}><Navigate className="size-4" />{t('directions')}</a>
                <a className="btn btn-quiet px-4 py-2" target="_blank" rel="noreferrer" href={mapsSearch(`${p.name} near me`)}><Search className="size-4" />{t('nearest')}</a>
                {p.branches_page && <a className="btn btn-quiet px-4 py-2" target="_blank" rel="noreferrer" href={p.branches_page}>{t('branchList')}<External className="size-4" /></a>}
                {p.phone && <a className="btn btn-quiet px-4 py-2" href={`tel:${p.phone.replace(/\s/g, '')}`}><Phone className="size-4" />{t('call')}</a>}
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <section className="panel p-5">
            <h2 className="text-sm font-semibold text-ink-2">{t('yourExchange')}</h2>
            <p className="num mt-1 font-semibold">{amount(s.amount, s.have)} {s.have} {t('to')} {s.want}</p>
            {o ? (
              <>
                <p className="mt-4 text-xs text-ink-3">{t('youGet')} {t('here')}</p>
                <p className="wide num text-3xl font-extrabold tracking-tight">
                  <CountUp value={o.payout} format={v => money(v, s.want)} /> <span className="text-base font-semibold text-ink-3">{s.want}</span>
                </p>
                <p className="num mt-1 text-sm text-ink-2">{o.steps.map(x => rateText(x.r.base, x.r.quote, x.rate)).join(', ')}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Freshness iso={o.published_at} current={o.current} now={now} />
                  {o.channel === 'transfer' && <span className="chip bg-sky text-royal-ink">{t('transferOnly')}</span>}
                </div>
                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  {view.rank > 0 && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-ink-3">{t('place')}</dt>
                      <dd className="font-semibold">{view.rank} {t('rankOf')} {view.total}</dd>
                    </div>
                  )}
                  {view.best != null && view.best > o.payout && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-ink-3">{t('vsBest')}</dt>
                      <dd className="num font-semibold text-down">{money(view.best - o.payout, s.want)} {s.want}</dd>
                    </div>
                  )}
                  {view.nbc != null && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-ink-3">{t('official')}</dt>
                      <dd className="num text-right"><span className="font-semibold">{money(view.nbc, s.want)}</span> <span className="text-xs text-ink-3">({pct(o.payout / view.nbc - 1)})</span></dd>
                    </div>
                  )}
                </dl>
              </>
            ) : <p className="mt-3 text-sm text-ink-2">{t('noPair')}</p>}
            <a href={p.rates_page || p.website} target="_blank" rel="noreferrer" className="btn btn-quiet mt-4 w-full px-4 py-2 text-sm">{t('checkSite')}<External className="size-4" /></a>
          </section>
          <p className="rounded-2xl bg-warn-soft p-4 text-sm text-warn">{t('fees')}</p>
        </aside>
      </div>
    </div>
  )
}
