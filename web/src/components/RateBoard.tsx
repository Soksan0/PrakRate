import { useState } from 'react'
import { BankTile } from './ResultCard'
import { ArrowRight } from './Icons'
import { Link } from 'react-router-dom'
import { expiresAt } from '../lib/compare'
import type { Dataset } from '../lib/data'
import { when } from '../lib/format'
import { useI18n } from '../lib/i18n'

/** The counter board: every bank's current cash USD/KHR rate, best numbers lit in gold. */
export default function RateBoard({ data, now }: { data: Dataset; now: number }) {
  const { t, lang } = useI18n()
  const holidays = new Set(data.meta.holidays)
  const names = Object.fromEntries(data.providers.map(p => [p.id, p.name]))
  const rows = data.rates
    .filter(r => r.base === 'USD' && r.quote === 'KHR' && r.channel === 'cash' && now <= expiresAt(r, holidays))
    .sort((a, b) => (b.buy ?? 0) - (a.buy ?? 0) || (a.sell ?? 1e9) - (b.sell ?? 1e9))
  const topBuy = Math.max(...rows.map(r => r.buy ?? 0))
  const topSell = Math.min(...rows.map(r => r.sell ?? Infinity))
  const linkOnly = data.providers.filter(p => p.listing === 'link')
  const [more, setMore] = useState(false)
  const lit = 'bg-gold text-deeper shadow-[0_0_18px_-2px_rgb(246_195_67/.55)]'

  return (
    <section aria-labelledby="board-h" className="overflow-hidden rounded-2xl bg-deeper text-white shadow-[0_30px_60px_-30px_rgb(0_0_0/.6)] ring-1 ring-white/10">
      <div className="flex items-baseline justify-between gap-3 border-b border-white/10 px-5 py-4">
        <h2 id="board-h" className="wide font-bold">{t('boardTitle')}</h2>
        <span className="text-xs text-white/60">{t('boardUnit')}</span>
      </div>
      <table className="w-full">
        <thead>
          <tr className="text-left text-xs text-white/55">
            <th className="px-3 pt-3 pb-1 font-medium min-[360px]:px-4 sm:px-5">{t('bank')}</th>
            <th className="px-2 pt-3 pb-1 text-right font-medium">{t('buys')}</th>
            <th className="px-3 pt-3 pb-1 text-right font-medium min-[360px]:px-4 sm:px-5">{t('sells')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.provider} className="board-row group border-t border-white/[.06]" style={{ animationDelay: `${120 + i * 70}ms` }}>
              <td className="px-3 py-2.5 min-[360px]:px-4 sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="max-[359px]:hidden"><BankTile id={r.provider} name={names[r.provider]} size="sm" /></div>
                  <div>
                    <Link to={`/provider/${r.provider}`} className="font-semibold underline-offset-4 group-hover:underline">{names[r.provider]}</Link>
                    <p className="text-xs text-white/50">{when(r.published_at, r.has_time, lang)}</p>
                  </div>
                </div>
              </td>
              {[[r.buy, r.buy === topBuy, 'px-1 min-[360px]:px-2'], [r.sell, r.sell === topSell, 'px-3 min-[360px]:px-4 sm:px-5']].map(([v, best, pad], j) => (
                <td key={j} className={`${pad} py-2.5 text-right`}>
                  <span className={`narrow num inline-block rounded-md px-1.5 py-0.5 text-lg font-bold transition-colors min-[360px]:text-xl sm:text-2xl ${best ? lit : ''}`}>
                    {(v as number | null)?.toLocaleString('en-US') ?? '–'}
                  </span>
                </td>
              ))}
            </tr>
          ))}
          {more && linkOnly.map(p => (
            <tr key={p.id} className="border-t border-white/[.06]">
              <td className="px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <BankTile id={p.id} name={p.name} size="sm" />
                  <a href={p.rates_page || p.website} target="_blank" rel="noreferrer" className="font-semibold underline-offset-4 hover:underline">{p.name}</a>
                </div>
              </td>
              <td colSpan={2} className="px-4 py-2.5 text-right sm:px-5">
                <a href={p.rates_page || p.website} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20">
                  {t('visitSiteBtn')}<ArrowRight className="size-4" />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {linkOnly.length > 0 && (
        <button type="button" onClick={() => setMore(m => !m)} aria-expanded={more}
          className="flex w-full items-center justify-between border-t border-white/10 px-5 py-3 text-left text-sm font-semibold text-white/80 hover:text-white">
          <span>{more ? t('collapseBanks') : `${t('seeOtherBanks')} (${linkOnly.length})`}</span>
          <span aria-hidden className={`transition-transform ${more ? 'rotate-180' : ''}`}>▾</span>
        </button>
      )}
      <p className="border-t border-white/10 px-5 py-3 text-xs text-white/60">{t('boardNote')}</p>
    </section>
  )
}
