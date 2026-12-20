import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Guilloche from '../components/Guilloche'
import { Loading, LoadError } from '../components/Layout'
import { ArrowRight } from '../components/Icons'
import RateBoard from '../components/RateBoard'
import SearchBar, { DEFAULT_SEARCH, toQuery, type SearchState } from '../components/SearchBar'
import { compareBanks } from '../lib/compare'
import { useRates } from '../lib/data'
import { BankTile } from '../components/ResultCard'
import { host, money, amount, when } from '../lib/format'
import { useI18n } from '../lib/i18n'

const COMMON: SearchState[] = [
  { have: 'USD', want: 'KHR', amount: 100 },
  { have: 'KHR', want: 'USD', amount: 400000 },
  { have: 'THB', want: 'KHR', amount: 1000 },
  { have: 'USD', want: 'THB', amount: 200 },
  { have: 'VND', want: 'KHR', amount: 1000000 },
  { have: 'EUR', want: 'USD', amount: 100 },
]

export default function Home() {
  const { t, lang } = useI18n()
  const { data, error } = useRates()
  const [now] = useState(() => Date.now())
  const [moreBanks, setMoreBanks] = useState(false)

  const common = useMemo(() => {
    if (!data) return []
    const holidays = new Set(data.meta.holidays)
    const listed = data.providers.filter(p => p.listing === 'public').map(p => p.id)
    return COMMON.map(s => ({ s, best: compareBanks(data.rates, listed, s.have, s.want, s.amount, now, holidays).ranked[0] }))
  }, [data, now])

  if (error) return <LoadError />
  const name = (id: string) => data?.providers.find(p => p.id === id)?.name ?? id
  const banks = data?.meta.sources.filter(s => s.id !== 'nbc') ?? []
  const linkOnly = data?.providers.filter(p => p.listing === 'link') ?? []

  return (
    <div>
      <section className="relative overflow-hidden bg-deep text-white">
        <Guilloche />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pt-12 pb-16 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:pt-16 lg:pb-20">
          <div>
            <h1 className="wide max-w-[16ch] text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">{t('heroTitle')}</h1>
            <div className="mt-8 rounded-2xl bg-white p-4 text-ink shadow-[0_24px_50px_-24px_rgb(0_0_0/.55)] sm:p-5">
              <SearchBar initial={DEFAULT_SEARCH} currencies={data?.meta.currencies ?? ['USD', 'KHR']} />
            </div>
          </div>
          {data ? <RateBoard data={data} now={now} /> : <Loading />}
        </div>
      </section>

      {data && (
        <>
          <section className="mx-auto max-w-6xl px-4 py-12">
            <h2 className="wide mb-4 text-xl font-bold">{t('common')}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {common.map(({ s, best }) => (
                <li key={`${s.have}${s.want}`} className="min-w-0">
                  <Link to={`/compare?${toQuery(s)}`} className="lift panel flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="num font-semibold">{amount(s.amount, s.have)} {s.have} <span className="text-ink-3">{t('to')}</span> {s.want}</p>
                      {best ? (
                        <p className="num text-sm text-ink-2">
                          <span className="font-semibold text-ink">{money(best.payout, s.want)} {s.want}</span> {t('bestAt').toLowerCase()} {name(best.provider)}
                        </p>
                      ) : <p className="text-sm text-ink-3">{t('noPair')}</p>}
                    </div>
                    <span className="go btn btn-quiet size-9 shrink-0 rounded-full p-0"><ArrowRight className="size-4" /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="mx-auto max-w-6xl px-4 pb-12">
            <div className="grid gap-6 rounded-2xl border border-gold/50 bg-gold-soft p-6 shadow-[0_1px_0_rgb(255_255_255/.6)_inset] lg:grid-cols-[1fr_1.6fr] lg:items-center">
              <div>
                <h2 className="wide text-xl font-bold">{t('sourcesTitle')}</h2>
                <p className="mt-2 text-sm text-ink-2">{t('sourcesNote')}</p>
              </div>
              <ul className="grid grid-cols-1 gap-2 min-[460px]:grid-cols-2 sm:grid-cols-3">
                {banks.map(s => (
                  <li key={s.id} className="flex">
                    <a href={s.url} target="_blank" rel="noreferrer" className="lift flex w-full min-w-0 items-center gap-3 rounded-xl border border-gold/40 bg-white px-3 py-2.5">
                      <BankTile id={s.id} name={s.name} size="sm" />
                      <span className="min-w-0">
                        <span className="block text-sm leading-snug font-semibold">{s.name}</span>
                        <span className="block text-xs break-words text-ink-3">{host(s.url)}</span>
                        <span className="block text-xs text-ink-3">{when(s.read_at, true, lang)}</span>
                      </span>
                    </a>
                  </li>
                ))}
                {!moreBanks && (
                  <li className="flex">
                    <button type="button" onClick={() => setMoreBanks(true)} aria-expanded={moreBanks}
                      className="lift flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-dashed border-gold/60 bg-white/60 px-3 py-2.5 text-left">
                      <span className="text-sm font-semibold">{t('seeOtherBanks')} ({linkOnly.length})</span>
                      <ArrowRight className="size-4 shrink-0" />
                    </button>
                  </li>
                )}
                {moreBanks && linkOnly.map(p => (
                  <li key={p.id} className="flex">
                    <a href={p.rates_page || p.website} target="_blank" rel="noreferrer" className="lift flex w-full min-w-0 items-center gap-3 rounded-xl border border-gold/40 bg-white px-3 py-2.5">
                      <BankTile id={p.id} name={p.name} size="sm" />
                      <span className="min-w-0">
                        <span className="block text-sm leading-snug font-semibold">{p.name}</span>
                        <span className="block text-xs break-words text-ink-3">{host(p.website)}</span>
                        <span className="block text-xs text-ink-3">{t('visitSiteBtn')} ↗</span>
                      </span>
                    </a>
                  </li>
                ))}
                {moreBanks && (
                  <li className="flex">
                    <button type="button" onClick={() => setMoreBanks(false)} aria-expanded={moreBanks}
                      className="lift flex min-h-11 w-full min-w-0 items-center justify-center gap-3 rounded-xl border border-dashed border-gold/60 bg-white/60 px-3 py-2.5 text-sm font-semibold">
                      {t('showFewerBanks')}
                    </button>
                  </li>
                )}
              </ul>
            </div>
          </section>

          <section className="mx-auto max-w-6xl px-4 pb-16">
            <div className="flex flex-col gap-5 rounded-2xl bg-sky p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="wide text-xl font-bold">{t('changersTeaserTitle')}</h2>
                <p className="mt-1 max-w-[60ch] text-ink-2">{t('changersTeaser')}</p>
              </div>
              <Link to="/changers" className="btn btn-primary shrink-0 px-5 py-3">{t('findChanger')}</Link>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
