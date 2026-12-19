import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CURRENCIES } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { pairKey } from '../lib/payout'
import { SwapIcon } from './Icons'

export interface SearchState { have: string; want: string; amount: number; type: 'cash' | 'transfer' | 'any' }

export const toQuery = (s: SearchState) =>
  new URLSearchParams({ have: s.have, want: s.want, amount: String(s.amount), type: s.type }).toString()

export function parseQuery(p: URLSearchParams): SearchState {
  const cur = (v: string | null, d: string) => (v && CURRENCIES[v] ? v : d)
  const type = p.get('type')
  const amount = Number(p.get('amount'))
  return {
    have: cur(p.get('have'), 'USD'), want: cur(p.get('want'), 'KHR'),
    amount: amount > 0 ? amount : 100,
    type: type === 'transfer' || type === 'any' ? type : 'cash',
  }
}

function CurrencyField({ label, value, onChange, id, compact }: {
  label: string; value: string; onChange: (v: string) => void; id: string; compact?: boolean
}) {
  const { lang } = useI18n()
  return (
    <label htmlFor={id} className={`relative flex flex-col rounded-xl border border-slate-300 bg-white px-3 hover:border-slate-400 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100 ${compact ? 'py-1.5' : 'py-2.5'}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <span className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700" aria-hidden>{CURRENCIES[value].symbol}</span>
        <select id={id} value={value} onChange={e => onChange(e.target.value)}
          className="w-full appearance-none bg-transparent pr-6 font-semibold text-ink outline-none cursor-pointer">
          {Object.entries(CURRENCIES).map(([c, n]) => <option key={c} value={c}>{c} · {n[lang]}</option>)}
        </select>
        <svg className="pointer-events-none absolute right-3 bottom-3.5 size-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden><path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.8" fill="none" /></svg>
      </span>
    </label>
  )
}

export default function SearchBar({ initial, pairs, compact }: { initial: SearchState; pairs: string[]; compact?: boolean }) {
  const { t } = useI18n()
  const nav = useNavigate()
  const [s, setS] = useState(initial)
  const [amountText, setAmountText] = useState(String(initial.amount))
  useEffect(() => { setS(initial); setAmountText(String(initial.amount)) }, [initial.have, initial.want, initial.amount, initial.type])

  const supported = s.have !== s.want && pairKey(pairs, s.have, s.want) != null
  const set = (patch: Partial<SearchState>) => setS(p => ({ ...p, ...patch }))
  const setHave = (have: string) => set(have === s.want ? { have, want: s.have } : { have })
  const setWant = (want: string) => set(want === s.have ? { want, have: s.want } : { want })

  function submit(e: FormEvent) {
    e.preventDefault()
    const amount = Number(amountText.replace(/,/g, ''))
    if (!(amount > 0) || !supported) return
    nav(`/compare?${toQuery({ ...s, amount })}`)
  }

  const types: SearchState['type'][] = ['cash', 'transfer', 'any']
  return (
    <form onSubmit={submit} className={compact ? '' : 'card p-4 sm:p-5 shadow-xl shadow-brand-900/10'}>
      <div className="mb-3 inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label={t('txnType')}>
        {types.map(ty => (
          <button type="button" key={ty} className="seg" aria-pressed={s.type === ty} onClick={() => set({ type: ty })}>{t(ty)}</button>
        ))}
      </div>
      <div className={`grid gap-2 ${compact ? 'md:grid-cols-[1fr_1.2fr_auto_1.2fr_auto]' : 'md:grid-cols-[1fr_1.3fr_auto_1.3fr_auto]'} items-stretch`}>
        <label htmlFor="amount" className={`flex flex-col rounded-xl border border-slate-300 bg-white px-3 hover:border-slate-400 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100 ${compact ? 'py-1.5' : 'py-2.5'}`}>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t('amount')}</span>
          <input id="amount" inputMode="decimal" autoComplete="off" value={amountText}
            onChange={e => setAmountText(e.target.value.replace(/[^\d.,]/g, ''))}
            className="w-full bg-transparent text-lg font-bold tabular outline-none" />
        </label>
        <CurrencyField id="have" label={t('youHave')} value={s.have} onChange={setHave} compact={compact} />
        <button type="button" aria-label={t('swap')} title={t('swap')} onClick={() => set({ have: s.want, want: s.have })}
          className="btn mx-auto size-10 self-center rounded-full border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-brand-700 md:rotate-90">
          <SwapIcon className="size-4" />
        </button>
        <CurrencyField id="want" label={t('youWant')} value={s.want} onChange={setWant} compact={compact} />
        <button type="submit" disabled={!supported}
          className="btn bg-brand-600 px-6 py-3 text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300">
          {t('search')}
        </button>
      </div>
      {!supported && <p className="mt-2 text-sm text-amber-800">{t('noPair')}</p>}
    </form>
  )
}
