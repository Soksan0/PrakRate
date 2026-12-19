import type { Freshness, Verification } from '../lib/types'
import { useI18n, type Key } from '../lib/i18n'
import { relTime } from '../lib/format'
import { Alert, Check, Clock, Info } from './Icons'

const FR: Record<Freshness, string> = {
  fresh: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  stale: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  expired: 'bg-slate-100 text-slate-600 ring-1 ring-slate-300',
}

export function FreshnessChip({ f, iso, now }: { f: Freshness; iso: string; now: Date }) {
  const { t, lang } = useI18n()
  const Icon = f === 'fresh' ? Check : f === 'stale' ? Clock : Alert
  return <span className={`chip ${FR[f]}`} title={new Date(iso).toString()}>
    <Icon className="size-3.5" />{t(f)} · {relTime(iso, now, lang)}
  </span>
}

const VR: Record<Verification, string> = {
  provider_confirmed: 'bg-emerald-50 text-emerald-800',
  auto_authorized: 'bg-sky-50 text-sky-800',
  community: 'bg-violet-50 text-violet-800',
  indicative: 'bg-slate-100 text-slate-700',
  demo: 'bg-amber-50 text-amber-900',
}

export function VerificationBadge({ v }: { v: Verification }) {
  const { t } = useI18n()
  return <span className={`chip ${VR[v]}`}><Info className="size-3.5" />{t(`v_${v}` as Key)}</span>
}

export function ProviderAvatar({ name, kind, size = 'md' }: { name: string; kind: string; size?: 'md' | 'lg' }) {
  const initials = name.replace(/^Demo Changer – /, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const cls = kind === 'bank' ? 'bg-brand-100 text-brand-900' : 'bg-amber-100 text-amber-900'
  const sz = size === 'lg' ? 'size-14 text-lg' : 'size-11 text-sm'
  return <div className={`${sz} ${cls} shrink-0 rounded-xl grid place-items-center font-bold`} aria-hidden="true">{initials}</div>
}
