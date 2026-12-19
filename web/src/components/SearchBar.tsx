import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CURRENCIES } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { ChevronDown, SwapIcon } from './Icons'

export interface SearchState { have: string; want: string; amount: number }
export const DEFAULT_SEARCH: SearchState = { have: 'USD', want: 'KHR', amount: 100 }

export const toQuery = (s: SearchState) => new URLSearchParams({ have: s.have, want: s.want, amount: String(s.amount) }).toString()
export function parseQuery(p: URLSearchParams): SearchState {
  const cur = (v: string | null, d: string) => (v && CURRENCIES[v] ? v : d)
  const amount = Number(p.get('amount'))
  return { have: cur(p.get('have'), 'USD'), want: cur(p.get('want'), 'KHR'), amount: amount > 0 ? amount : 100 }
}

function CurrencyField({ id, label, value, options, onChange }: {
  id: string; label: string; value: string; options: string[]; onChange: (v: string) => void
}) {
  const { lang } = useI18n()
  return (
    <label htmlFor={id} className="field relative flex min-w-0 cursor-pointer flex-col">
      <span className="text-xs font-medium text-ink-3">{label}</span>
      <span className="flex items-baseline gap-2 pr-5">
        <span className="wide text-xl font-bold">{value}</span>
        <span className="hidden truncate text-sm text-ink-2 sm:inline">{CURRENCIES[value]?.[lang]}</span>
      </span>
      <ChevronDown className="pointer-events-none absolute right-3 bottom-3.5 size-4 text-ink-3" />
      {/* The native list stays for touch and keyboard; it sits invisibly on top of the label. */}
      <select id={id} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(c => <option key={c} value={c}>{c} {CURRENCIES[c]?.[lang]}</option>)}
      </select>
    </label>
  )
}

/**
 * The hero form navigates on submit. With `live`, every change applies at once (the results page),
 * so there is nothing to press.
 */
export default function SearchBar({ initial, currencies, live, onChange }: {
  initial: SearchState; currencies: string[]; live?: boolean; onChange?: (s: SearchState) => void
}) {
  const { t } = useI18n()
  const nav = useNavigate()
  const [s, setS] = useState(initial)
  const [amountText, setAmountText] = useState(String(initial.amount))
  const [turns, setTurns] = useState(0)
  useEffect(() => {
    setS(initial)
    // keep what is being typed ("100." or "1,000") unless the amount really changed from outside
    setAmountText(text => (Number(text.replace(/,/g, '')) === initial.amount ? text : String(initial.amount)))
  }, [initial.have, initial.want, initial.amount])

  const apply = (next: SearchState) => { setS(next); if (live && next.amount > 0) onChange?.(next) }
  const setHave = (have: string) => apply(have === s.want ? { ...s, have, want: s.have } : { ...s, have })
  const setWant = (want: string) => apply(want === s.have ? { ...s, want, have: s.want } : { ...s, want })
  const swap = () => { setTurns(n => n + 1); apply({ ...s, have: s.want, want: s.have }) }
  const setAmount = (text: string) => {
    const clean = text.replace(/[^\d.,]/g, '')
    setAmountText(clean)
    apply({ ...s, amount: Number(clean.replace(/,/g, '')) })
  }

  const problem = s.have === s.want ? t('pickTwo') : !(s.amount > 0) ? t('enterAmount') : null
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!problem) nav(`/compare?${toQuery(s)}`)
  }

  return (
    <form onSubmit={submit}>
      <div className={`grid items-stretch gap-2 grid-cols-[1fr_auto_1fr] ${live ? 'md:grid-cols-[minmax(8rem,.8fr)_1fr_auto_1fr]' : 'lg:grid-cols-[1fr_auto_1fr]'}`}>
        <label htmlFor="amount" className={`field col-span-3 flex flex-col ${live ? 'md:col-span-1' : ''}`}>
          <span className="text-xs font-medium text-ink-3">{t('amount')}</span>
          <input id="amount" inputMode="decimal" autoComplete="off" value={amountText} onChange={e => setAmount(e.target.value)}
            className="wide num w-full bg-transparent text-xl font-bold outline-none" />
        </label>
        <CurrencyField id="have" label={t('youHave')} value={s.have} options={currencies} onChange={setHave} />
        <button type="button" onClick={swap} aria-label={t('swap')} title={t('swap')}
          className="btn btn-quiet size-11 self-center rounded-full p-0 text-ink-2 hover:text-royal">
          <SwapIcon className="spin size-4" style={{ transform: `rotate(${turns * 180 + 90}deg)` }} />
        </button>
        <CurrencyField id="want" label={t('youWant')} value={s.want} options={currencies} onChange={setWant} />
      </div>
      {problem && <p role="alert" className="mt-2 text-sm font-medium text-down">{problem}</p>}
      {!live && (
        <button type="submit" disabled={!!problem} className="btn btn-primary mt-3 w-full px-6 py-3.5 text-base">
          {t('compare')}
        </button>
      )}
    </form>
  )
}
