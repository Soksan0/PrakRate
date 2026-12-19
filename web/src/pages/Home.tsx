import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import SearchBar, { toQuery, type SearchState } from '../components/SearchBar'
import { ArrowRight, Check, Clock, Info } from '../components/Icons'
import { useDataset } from '../lib/data'
import { money } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { compare } from '../lib/payout'

const POPULAR: SearchState[] = [
  { have: 'USD', want: 'KHR', amount: 100, type: 'cash' },
  { have: 'KHR', want: 'USD', amount: 400000, type: 'cash' },
  { have: 'THB', want: 'KHR', amount: 1000, type: 'cash' },
  { have: 'USD', want: 'THB', amount: 200, type: 'cash' },
  { have: 'VND', want: 'KHR', amount: 1000000, type: 'cash' },
  { have: 'EUR', want: 'USD', amount: 100, type: 'cash' },
]

const DEFAULT: SearchState = { have: 'USD', want: 'KHR', amount: 100, type: 'cash' }
const COPY = {
  en: [
    ['Ranked by what you receive', 'Fees, minimums and buy/sell direction are applied before ranking.'],
    ['Every rate shows its age', 'Stale quotes are flagged; expired ones never appear in the ranking.'],
    ['Sources you can check', 'Each quote shows where it came from and how it was verified.'],
  ],
  km: [
    ['តម្រៀបតាមចំនួនដែលអ្នកទទួលបាន', 'កម្រៃ ចំនួនអប្បបរមា និងទិសដៅទិញ/លក់ ត្រូវបានគណនាមុនពេលតម្រៀប។'],
    ['អត្រានីមួយៗបង្ហាញពេលវេលា', 'អត្រាចាស់ត្រូវបានសម្គាល់ ហើយអត្រាផុតកំណត់មិនបង្ហាញក្នុងចំណាត់ថ្នាក់ទេ។'],
    ['ប្រភពដែលអ្នកអាចពិនិត្យបាន', 'អត្រានីមួយៗបង្ហាញប្រភព និងរបៀបផ្ទៀងផ្ទាត់។'],
  ],
}

export default function Home() {
  const { t, lang } = useI18n()
  const { data } = useDataset()
  const now = useMemo(() => new Date(), [data])
  const bestFor = (s: SearchState) => {
    if (!data) return null
    const r = compare(data.quotes, s.have, s.want, s.amount, s.type === 'any' ? null : s.type, now).find(x => x.rankable)
    return r ? { payout: r.payout!, name: data.providers.find(p => p.id === r.quote.provider_id)?.name ?? '' } : null
  }
  const icons = [Check, Clock, Info]

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-brand-600 text-white">
        <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="relative mx-auto max-w-6xl px-4 pt-12 pb-28 sm:pt-16">
          <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">{t('heroTitle')}</h1>
          <p className="mt-4 max-w-2xl text-white/80 sm:text-lg">{t('heroSub')}</p>
        </div>
      </section>
      <div className="relative mx-auto -mt-20 max-w-6xl px-4">
        <SearchBar initial={DEFAULT} pairs={data?.meta.pairs ?? ['USD/KHR']} />
      </div>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="mb-4 text-lg font-bold">{t('popular')}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR.map(s => {
            const b = bestFor(s)
            return (
              <li key={`${s.have}${s.want}`}>
                <Link to={`/compare?${toQuery(s)}`} className="card group flex items-center justify-between gap-3 p-4 hover:border-brand-500 hover:shadow-md">
                  <div className="min-w-0">
                    <p className="font-semibold tabular">{money(s.amount, s.have)} {s.have} → {s.want}</p>
                    <p className="truncate text-sm text-slate-500 tabular">
                      {b ? <>{t('bestDeal')}: <span className="font-semibold text-ink">{money(b.payout, s.want)} {s.want}</span> · {b.name}</> : '\u00a0'}
                    </p>
                  </div>
                  <ArrowRight className="size-5 shrink-0 text-slate-400 group-hover:text-brand-600" />
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <ul className="grid gap-4 sm:grid-cols-3">
          {COPY[lang].map(([h, p], i) => {
            const Icon = icons[i]
            return (
              <li key={h} className="card p-5">
                <div className="mb-3 grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon /></div>
                <h3 className="font-semibold">{h}</h3>
                <p className="mt-1 text-sm text-slate-600">{p}</p>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
