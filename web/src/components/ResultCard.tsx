import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Offer } from '../lib/compare'
import type { Provider } from '../lib/data'
import { ago, initials, money, pct, rateText } from '../lib/format'
import { useI18n } from '../lib/i18n'
import CountUp from './CountUp'
import { ArrowRight, Check, Clock } from './Icons'

/** Banks whose own icon is in public/logos. Any other bank, or a logo that fails to load, shows initials. */
const LOGOS = new Set(['acleda', 'canadia', 'ftb', 'kbprasac', 'sacombank', 'wing', 'vattanac', 'aba', 'cpb', 'mb', 'phillip', 'amret', 'prince', 'bred'])

export function BankTile({ id, name, size = 'md' }: { id: string; name: string; size?: 'sm' | 'md' | 'lg' }) {
  const [broken, setBroken] = useState(false)
  const box = size === 'lg' ? 'size-14 rounded-xl text-lg' : size === 'sm' ? 'size-8 rounded-lg text-xs' : 'size-11 rounded-xl text-sm'
  return LOGOS.has(id) && !broken ? (
    <img src={`./logos/${id}.png`} alt="" width={64} height={64} loading="lazy" onError={() => setBroken(true)}
      className={`shrink-0 bg-white object-cover ring-1 ring-black/10 ${box}`} />
  ) : (
    <div aria-hidden className={`wide grid shrink-0 place-items-center bg-sky font-bold text-royal-ink ${box}`}>{initials(name)}</div>
  )
}

export function Freshness({ iso, current, now }: { iso: string; current: boolean; now: number }) {
  const { t, lang } = useI18n()
  return current
    ? <span className="chip bg-ok-soft text-ok" title={new Date(iso).toString()}><Check className="size-3.5" />{t('updated')} {ago(iso, now, lang)}</span>
    : <span className="chip bg-warn-soft text-warn" title={new Date(iso).toString()}><Clock className="size-3.5" />{t('older')} {ago(iso, now, lang)}</span>
}

export default function ResultCard({ o, p, want, best, nbc, now, href }: {
  o: Offer; p: Provider; want: string; best: number | null; nbc: number | null; now: number; href: string
}) {
  const { t } = useI18n()
  const isBest = o.current && best != null && o.payout === best
  const behind = o.current && best != null ? best - o.payout : 0
  const rates = o.steps.map(s => rateText(s.r.base, s.r.quote, s.rate)).join(', ')

  return (
    <Link to={href}
      className={`lift panel block p-4 sm:p-5 ${isBest ? 'border-royal ring-2 ring-royal' : ''} ${o.current ? '' : 'opacity-80'}`}>
      {isBest && <p className="-mt-1 mb-3 inline-block rounded-md bg-gold px-2 py-0.5 text-xs font-bold text-deeper">{t('paysMost')}</p>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 gap-3">
          <BankTile id={p.id} name={p.name} />
          <div className="min-w-0 space-y-1.5">
            <h3 className="font-semibold">{p.name}</h3>
            <p className="num text-sm text-ink-2">
              {o.steps.length > 1 && <span className="text-ink-3">{t('via')} {o.steps[0].to}: </span>}{rates}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Freshness iso={o.published_at} current={o.current} now={now} />
              {o.channel === 'transfer' && <span className="chip bg-sky text-royal-ink" title={t('transferWhy')}>{t('transferOnly')}</span>}
            </div>
          </div>
        </div>
        <div className="flex items-end justify-between gap-4 border-t border-line pt-3 sm:border-0 sm:pt-0 sm:text-right">
          <div>
            <p className="text-xs text-ink-3">{t('youGet')}</p>
            <p className="wide num text-2xl font-extrabold tracking-tight sm:text-[1.75rem]">
              <CountUp value={o.payout} format={v => money(v, want)} /> <span className="text-base font-semibold text-ink-3">{want}</span>
            </p>
            <p className="num text-xs text-ink-3">
              {behind > 0 && <span className="font-medium text-down">{money(behind, want)} {t('vsBest')}</span>}
              {behind > 0 && nbc ? <br /> : null}
              {nbc ? <span>{pct(o.payout / nbc - 1)} {t('vsNbc')}</span> : null}
            </p>
          </div>
          <span className="go btn btn-quiet size-10 shrink-0 rounded-full p-0" title={t('details')}><ArrowRight className="size-4" /></span>
        </div>
      </div>
    </Link>
  )
}
