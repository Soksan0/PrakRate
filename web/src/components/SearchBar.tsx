import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { MAX_AMOUNT, amountToParam, caretAfterFormat, formatAmountInput, parseAmount, parseAmountParam } from '../lib/amount'
import { CURRENCIES } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { ChevronDown, SwapIcon } from './Icons'

export interface SearchState { have: string; want: string; amount: number }
export const DEFAULT_SEARCH: SearchState = { have: 'USD', want: 'KHR', amount: 100 }

export const toQuery = (s: SearchState) => new URLSearchParams({ have: s.have, want: s.want, amount: amountToParam(s.amount) }).toString()
export function parseQuery(p: URLSearchParams): SearchState {
  const cur = (v: string | null, d: string) => (v && Object.hasOwn(CURRENCIES, v) ? v : d)
  const amount = parseAmountParam(p.get('amount'))
  return { have: cur(p.get('have'), 'USD'), want: cur(p.get('want'), 'KHR'), amount: amount != null && amount > 0 && amount <= MAX_AMOUNT ? amount : 100 }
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
  const [amountText, setAmountText] = useState(formatAmountInput(String(initial.amount)))
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [turns, setTurns] = useState(0)
  // States this box sent to the address bar. When the address bar hands one back it is our own echo: on a slow phone an
  // echo of an older amount can arrive after newer typing, and must not overwrite what is in the box.
  const sent = useRef<string[]>([])
  const stateKey = (x: SearchState) => `${x.have}|${x.want}|${x.amount}`
  useEffect(() => {
    const i = sent.current.indexOf(stateKey(initial))
    if (i !== -1) { sent.current.splice(0, i + 1); return }
    sent.current = []
    setS(initial)
    // keep what is being typed ("100." or "1,000") unless the amount really changed from outside
    setAmountText(text => (parseAmount(text) === initial.amount ? text : formatAmountInput(String(initial.amount))))
  }, [initial.have, initial.want, initial.amount])

  const apply = (next: SearchState) => {
    setS(next)
    if (live && next.amount > 0 && next.amount <= MAX_AMOUNT) {
      sent.current.push(stateKey(next))
      if (sent.current.length > 30) sent.current.shift()
      onChange?.(next)
    }
  }
  const setHave = (have: string) => apply(have === s.want ? { ...s, have, want: s.have } : { ...s, have })
  const setWant = (want: string) => apply(want === s.have ? { ...s, want, have: s.want } : { ...s, want })
  const swap = () => { setTurns(n => n + 1); apply({ ...s, have: s.want, want: s.have }) }
  // Typed commas are ignored and the digits are grouped in threes; the cursor stays beside the same digit.
  const commit = (raw: string, caretPos: number) => {
    const digitsAfter = raw.slice(caretPos).replace(/[^\d.]/g, '').length
    const formatted = formatAmountInput(raw)
    const at = caretAfterFormat(formatted, digitsAfter)
    caret.current = at
    setAmountText(formatted)
    // when the text ends up the same as before, React will not redraw, so put the cursor back here
    if (formatted === amountText && inputRef.current) { inputRef.current.value = formatted; inputRef.current.setSelectionRange(at, at) }
    apply({ ...s, amount: parseAmount(formatted) })
  }
  const onAmount = (e: ChangeEvent<HTMLInputElement>) => commit(e.target.value, e.target.selectionStart ?? e.target.value.length)
  // Backspace just after a comma removes the digit before it; Delete just before a comma removes the digit after it.
  const onAmountKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget
    if (el.selectionStart !== el.selectionEnd) return
    const pos = el.selectionStart ?? 0
    const v = el.value
    if (e.key === 'Backspace' && pos >= 2 && v[pos - 1] === ',') { e.preventDefault(); commit(v.slice(0, pos - 2) + v.slice(pos), pos - 2) }
    else if (e.key === 'Delete' && v[pos] === ',' && pos + 2 <= v.length) { e.preventDefault(); commit(v.slice(0, pos + 1) + v.slice(pos + 2), pos) }
  }
  useLayoutEffect(() => {
    if (caret.current != null && inputRef.current) inputRef.current.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [amountText])

  const problem = s.have === s.want ? t('pickTwo') : !(s.amount > 0) ? t('enterAmount') : s.amount > MAX_AMOUNT ? t('amountTooBig') : null
  const lastGo = useRef('')
  function submit(e: FormEvent) {
    e.preventDefault()
    if (problem) return
    const path = `/compare?${toQuery(s)}`
    nav(path, { replace: path === lastGo.current }) // pressing Compare twice must not stack two identical history entries
    lastGo.current = path
  }

  return (
    <form onSubmit={submit}>
      <div className={`grid items-stretch gap-2 grid-cols-[1fr_auto_1fr] ${live ? 'md:grid-cols-[minmax(8rem,.8fr)_1fr_auto_1fr]' : 'lg:grid-cols-[1fr_auto_1fr]'}`}>
        <label htmlFor="amount" className={`field col-span-3 flex flex-col ${live ? 'md:col-span-1' : ''}`}>
          <span className="text-xs font-medium text-ink-3">{t('amount')}</span>
          <input id="amount" ref={inputRef} inputMode="decimal" autoComplete="off" value={amountText} onChange={onAmount} onKeyDown={onAmountKey}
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
