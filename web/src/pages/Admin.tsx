import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useDataset } from '../lib/data'
import { dateTime, relTime } from '../lib/format'
import { useI18n, type Key } from '../lib/i18n'
import { classify } from '../lib/payout'
import { LoadError, Loading } from './Results'

export default function Admin() {
  const { t, lang } = useI18n()
  const { data, error } = useDataset()
  const now = useMemo(() => new Date(), [data])
  if (error) return <LoadError error={error} />
  if (!data) return <Loading />

  const withF = data.quotes.map(q => ({ q, f: classify(q, now) }))
  const counts = { fresh: 0, stale: 0, expired: 0 }
  withF.forEach(x => counts[x.f]++)
  const problems = withF.filter(x => x.f !== 'fresh' || x.q.verification === 'indicative' || x.q.verification === 'community')
  const name = Object.fromEntries(data.providers.map(p => [p.id, p.name]))

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight">{t('admin')}</h1>
        <p className="text-slate-600">{t('adminSub')}</p>
        <p className="mt-1 text-sm text-slate-500">{t('generated')}: {dateTime(data.meta.generated_at, lang)} · {t('midMarket')}: {data.meta.mid_market_source}</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-4">
        <Stat label={t('quotes')} value={data.quotes.length} />
        <Stat label={t('fresh')} value={counts.fresh} tone="text-emerald-700" />
        <Stat label={t('stale')} value={counts.stale} tone="text-amber-700" />
        <Stat label={t('expired')} value={counts.expired} tone="text-slate-500" />
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">{t('adapter')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500"><tr className="border-b border-slate-200">
              <th className="py-2 pr-3">{t('adapter')}</th><th className="py-2 pr-3">{t('status')}</th><th className="py-2 pr-3">{t('ranAt')}</th><th className="py-2">{t('error')}</th></tr></thead>
            <tbody>
              {data.meta.adapter_runs.map((r, i) => {
                const disabled = r.error.startsWith('disabled')
                return (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-mono text-xs">{r.adapter}</td>
                    <td className="py-2 pr-3"><span className={`chip ${r.ok ? 'bg-emerald-50 text-emerald-800' : disabled ? 'bg-slate-100 text-slate-600' : 'bg-rose-50 text-rose-800'}`}>{t(r.ok ? 'ok' : disabled ? 'disabled' : 'failed')}</span></td>
                    <td className="py-2 pr-3 whitespace-nowrap">{dateTime(r.ran_at, lang)}</td>
                    <td className="py-2 text-xs text-slate-500">{r.error || (r.quotes ? `${r.quotes} rows` : '')}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">{t('notRanked')} / {t('stale')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500"><tr className="border-b border-slate-200">
              <th className="py-2 pr-3">{t('provider')}</th><th className="py-2 pr-3">{t('pair')}</th><th className="py-2 pr-3">{t('txnType')}</th>
              <th className="py-2 pr-3">{t('status')}</th><th className="py-2 pr-3">{t('verification')}</th><th className="py-2">{t('age')}</th></tr></thead>
            <tbody>
              {problems.map(({ q, f }, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="py-2 pr-3"><Link className="text-brand-700 hover:underline" to={`/provider/${q.provider_id}`}>{name[q.provider_id]}</Link></td>
                  <td className="py-2 pr-3 font-semibold">{q.base}/{q.quote}</td>
                  <td className="py-2 pr-3">{t(q.txn_type)}</td>
                  <td className="py-2 pr-3">{t(f)}</td>
                  <td className="py-2 pr-3">{t(`v_${q.verification}` as Key)}</td>
                  <td className="py-2 whitespace-nowrap">{relTime(q.collected_at, now, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">{t('coverage')}</h2>
        <div className="overflow-x-auto">
          <table className="text-xs">
            <thead><tr><th className="py-1 pr-3 text-left">{t('provider')}</th>{data.meta.pairs.map(p => <th key={p} className="px-1.5 py-1 font-mono">{p}</th>)}</tr></thead>
            <tbody>
              {data.providers.map(p => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="py-1.5 pr-3 whitespace-nowrap">{p.name}</td>
                  {data.meta.pairs.map(pair => {
                    const has = data.quotes.filter(q => q.provider_id === p.id && `${q.base}/${q.quote}` === pair).map(q => q.txn_type)
                    return <td key={pair} className="px-1.5 py-1.5 text-center">{has.length ? has.map(x => x === 'cash' ? 'C' : 'T').join('·') : <span className="text-slate-300">—</span>}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">C = {t('cash')}, T = {t('transfer')}</p>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value, tone = 'text-ink' }: { label: string; value: number; tone?: string }) {
  return <div className="card p-4"><p className="text-xs text-slate-500">{label}</p><p className={`text-3xl font-extrabold tabular ${tone}`}>{value}</p></div>
}
