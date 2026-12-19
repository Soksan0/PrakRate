import { Link } from 'react-router-dom'
import type { Provider } from '../lib/types'
import type { Result } from '../lib/payout'
import { money, pct, rate } from '../lib/format'
import { useI18n, type Key } from '../lib/i18n'
import { FreshnessChip, ProviderAvatar, VerificationBadge } from './Badges'
import { ArrowRight, Bank, MapPin, Store, Trophy } from './Icons'

export default function ResultCard({ r, provider, have, want, best, mid, now, href }: {
  r: Result; provider: Provider; have: string; want: string; best: number | null; mid: number | null; now: Date; href: string
}) {
  const { t } = useI18n()
  const q = r.quote
  const sellsBase = have === q.base
  const used = sellsBase ? q.buy : q.sell
  const isBest = r.rankable && best != null && r.payout === best
  const diff = r.payout != null && best != null ? r.payout - best : null
  const vsMid = r.payout != null && mid ? r.payout / mid - 1 : null
  const KindIcon = provider.kind === 'bank' ? Bank : Store

  return (
    <Link to={href} className={`card group block p-4 sm:p-5 transition hover:border-brand-500 hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand-500 ${isBest ? 'ring-2 ring-brand-500 border-brand-500' : ''} ${!r.rankable ? 'opacity-75' : ''}`}>
      {isBest && <div className="-mt-1 mb-3 inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-bold text-white"><Trophy className="size-3.5" />{t('bestDeal')}</div>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 gap-3">
          <ProviderAvatar name={provider.name} kind={provider.kind} />
          <div className="min-w-0 space-y-1.5">
            <h3 className="font-semibold text-ink group-hover:text-brand-700 truncate">{provider.name}</h3>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><KindIcon className="size-3.5" />{t(provider.kind === 'bank' ? 'bank' : 'changer')}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{provider.branches.length} {t(provider.branches.length === 1 ? 'branch' : 'branchesN')}</span>
              <span className="tabular">{t('rateUsed')}: 1 {q.base} = {rate(used)} {q.quote} <span className="text-slate-400">({t(sellsBase ? 'providerBuys' : 'providerSells')})</span></span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              <FreshnessChip f={r.freshness} iso={q.collected_at} now={now} />
              <VerificationBadge v={q.verification} />
              {(q.fee_pct > 0 || q.fee_flat > 0) && <span className="chip bg-slate-100 text-slate-700">{t('fee')}: {q.fee_pct ? `${q.fee_pct}%` : `${q.fee_flat} ${q.base}`}</span>}
              {q.min_amount != null && <span className="chip bg-slate-100 text-slate-700">{t('min')} {q.min_amount} {q.base}</span>}
            </div>
            {!r.rankable && r.reason && <p className="text-xs font-medium text-amber-800">{t(`r_${r.reason}` as Key)}</p>}
          </div>
        </div>
        <div className="flex items-end justify-between gap-4 sm:gap-5 sm:text-right border-t border-slate-100 pt-3 sm:border-0 sm:pt-0">
          <div>
            <p className="text-xs text-slate-500">{t('youGet')}</p>
            <p className={`text-2xl font-extrabold tabular tracking-tight ${r.payout == null ? 'text-slate-400' : 'text-ink'}`}>
              {r.payout != null ? money(r.payout, want) : '—'} <span className="text-base font-semibold text-slate-500">{want}</span>
            </p>
            <p className="text-xs tabular text-slate-500">
              {diff != null && diff !== 0 && r.rankable && <span className="text-rose-700">{money(diff, want)} {t('vsBest')} · </span>}
              {vsMid != null && <span>{pct(vsMid)} {t('vsMid')}</span>}
            </p>
          </div>
          <span className="btn shrink-0 border border-slate-300 px-3 py-2 text-sm text-slate-700 group-hover:border-brand-500 group-hover:text-brand-700 sm:size-10 sm:p-0 sm:rounded-full" title={t('viewDetails')}>
            <span className="sm:sr-only">{t('viewDetails')}</span><ArrowRight className="size-4" />
          </span>
        </div>
      </div>
      {q.conditions && <p className="mt-3 text-xs text-slate-500 border-t border-slate-100 pt-2">{q.conditions}</p>}
    </Link>
  )
}
