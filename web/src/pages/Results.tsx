import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ChangerCard, { topPicks } from '../components/ChangerCard'
import CountUp from '../components/CountUp'
import { Loading, LoadError } from '../components/Layout'
import ResultCard from '../components/ResultCard'
import SearchBar, { parseQuery, toQuery } from '../components/SearchBar'
import { compareBanks, roundDown } from '../lib/compare'
import { useChangers, useRates } from '../lib/data'
import { money, amount, nbcRate, rateText, when } from '../lib/format'
import { useI18n } from '../lib/i18n'

export default function Results() {
  const { t, lang } = useI18n()
  const { data, error } = useRates()
  const { data: changers } = useChangers()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const s = parseQuery(params)
  const [now] = useState(() => Date.now())

  const view = useMemo(() => {
    if (!data) return null
    const holidays = new Set(data.meta.holidays)
    const listed = data.providers.filter(p => p.listing === 'public').map(p => p.id)
    const { ranked, older } = compareBanks(data.rates, listed, s.have, s.want, s.amount, now, holidays)
    const official = nbcRate(data.reference.latest, s.have, s.want)
    const nbc = official ? roundDown(s.want, s.amount * official) : null
    const byId = Object.fromEntries(data.providers.map(p => [p.id, p]))
    return { ranked, older, nbc, official, byId, best: ranked[0]?.payout ?? null }
  }, [data, s.have, s.want, s.amount, now])

  if (error) return <LoadError />
  if (!data || !view) return <Loading />
  const q = toQuery(s)
  const linkOnly = data.providers.filter(p => p.listing === 'link')

  return (
    <div>
      <div className="z-20 border-b border-line bg-white/95 backdrop-blur md:sticky md:top-0">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <SearchBar initial={s} currencies={data.meta.currencies} live onChange={n => nav(`/compare?${toQuery(n)}`, { replace: true })} />
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_300px]">
        <section aria-live="polite" className="min-w-0">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h1 className="wide num text-2xl font-extrabold tracking-tight">
              {amount(s.amount, s.have)} {s.have} <span className="text-ink-3">{t('to')}</span> {s.want}
            </h1>
            <p className="text-sm text-ink-3">{view.ranked.length} {t('banksCompared')}</p>
          </div>

          {view.ranked.length === 0 && <p className="panel p-6 text-ink-2">{t('nothingCurrent')}</p>}
          <ol className="space-y-3">
            {view.ranked.map(o => (
              <li key={o.provider}>
                <ResultCard o={o} p={view.byId[o.provider]} want={s.want} best={view.best} nbc={view.nbc} now={now} href={`/provider/${o.provider}?${q}`} />
              </li>
            ))}
          </ol>

          {view.older.length > 0 && (
            <details className="group mt-6">
              <summary className="btn btn-ghost -ml-2 rounded-lg px-2 py-1.5 text-sm">
                <span className="transition-transform group-open:rotate-90">›</span>{t('olderTitle')} ({view.older.length})
              </summary>
              <p className="mt-1 mb-3 text-sm text-ink-3">{t('olderWhy')}</p>
              <ul className="space-y-3">
                {view.older.map(o => (
                  <li key={o.provider}>
                    <ResultCard o={o} p={view.byId[o.provider]} want={s.want} best={null} nbc={view.nbc} now={now} href={`/provider/${o.provider}?${q}`} />
                  </li>
                ))}
              </ul>
            </details>
          )}

          {linkOnly.length > 0 && (
            <p className="mt-6 text-sm text-ink-2">
              {t('linkOnly')}{' '}
              {linkOnly.map((p, i) => (
                <span key={p.id}><a href={p.rates_page || p.website} target="_blank" rel="noreferrer" className="font-medium text-royal hover:underline">{p.name}</a>{i < linkOnly.length - 1 ? ', ' : ''}</span>
              ))}
            </p>
          )}

          {changers && (
            <section className="mt-12" aria-labelledby="call-h">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 id="call-h" className="wide text-xl font-bold">{t('callTitle')}</h2>
                  <p className="text-sm text-ink-2">{t('callNote')}</p>
                </div>
                <Link to="/changers" className="btn btn-quiet px-3 py-2 text-sm">{t('seeAll')} ({changers.length})</Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {topPicks(changers).map(c => <ChangerCard key={c.id} c={c} />)}
              </div>
            </section>
          )}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          {view.nbc != null && view.official && (
            <section className="panel p-5">
              <h2 className="text-sm font-semibold text-ink-2">{t('official')}</h2>
              <p className="mt-1 text-sm text-ink-2">{t('officialLine')}</p>
              <p className="wide num mt-1 text-2xl font-extrabold">
                <CountUp value={view.nbc} format={v => money(v, s.want)} /> <span className="text-sm font-semibold text-ink-3">{s.want}</span>
              </p>
              <p className="num text-xs text-ink-3">{rateText(s.have, s.want, view.official)}, {when(`${data.reference.latest_day}T12:00:00+07:00`, false, lang)}</p>
              <p className="mt-3 text-xs text-ink-3">{t('officialNote')}</p>
            </section>
          )}
          <p className="rounded-2xl bg-warn-soft p-4 text-sm text-warn">{t('fees')}</p>
        </aside>
      </div>
    </div>
  )
}
