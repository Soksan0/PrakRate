import { useMemo, useState } from 'react'
import ChangerCard from '../components/ChangerCard'
import Guilloche from '../components/Guilloche'
import { Search } from '../components/Icons'
import { Loading, LoadError } from '../components/Layout'
import { useChangers, type Changer } from '../lib/data'
import { useI18n } from '../lib/i18n'

const PER_AREA = 6
const UNKNOWN = 'Area not known'
const byArea = (a: string, b: string) => (a === UNKNOWN ? 1 : b === UNKNOWN ? -1 : a.localeCompare(b))

export default function Changers() {
  const { t } = useI18n()
  const { data, error } = useChangers()
  const [q, setQ] = useState('')
  const [area, setArea] = useState<string>(() => { try { return sessionStorage.getItem('area') ?? '' } catch { return '' } })
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const pickArea = (a: string) => { setArea(a); try { sessionStorage.setItem('area', a) } catch { /* storage blocked */ } }

  const areas = useMemo(() => {
    const n = new Map<string, number>()
    for (const c of data ?? []) n.set(c.area, (n.get(c.area) ?? 0) + 1)
    return [...n].sort(([a], [b]) => byArea(a, b))
  }, [data])

  const groups = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const hit = (c: Changer) => (!area || c.area === area) &&
      words.every(w => `${c.name} ${c.address} ${c.area}`.toLowerCase().includes(w))
    const g = new Map<string, Changer[]>()
    for (const c of data ?? []) if (hit(c)) g.set(c.area, [...(g.get(c.area) ?? []), c])
    // shops with a phone or a checked address first within each area
    for (const list of g.values()) list.sort((a, b) => b.contacts.length - a.contacts.length || Number(b.address_verified) - Number(a.address_verified))
    return [...g].sort(([a], [b]) => byArea(a, b))
  }, [data, q, area])

  if (error) return <LoadError />
  if (!data) return <Loading />
  const shown = groups.reduce((n, [, l]) => n + l.length, 0)
  const chip = (on: boolean) => `btn shrink-0 rounded-full border px-3 py-1.5 text-sm ${on ? 'border-royal bg-royal text-white' : 'border-line bg-white text-ink-2 hover:border-ink-3/50 hover:text-ink'}`

  return (
    <div>
      <section className="relative overflow-hidden bg-deep text-white">
        <Guilloche />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-8">
          <h1 className="wide text-3xl font-extrabold tracking-tight sm:text-4xl">{t('changers')}</h1>
          <p className="mt-2 max-w-[60ch] text-white/80">{t('changersIntro')}</p>
          <label className="mt-6 flex max-w-xl items-center gap-2 rounded-xl bg-white px-3 py-3 text-ink focus-within:ring-4 focus-within:ring-gold/60">
            <Search className="size-5 text-ink-3" />
            <span className="sr-only">{t('searchChangers')}</span>
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('searchChangers')}
              className="w-full bg-transparent outline-none placeholder:text-ink-3" />
          </label>
        </div>
      </section>

      <div className="sticky top-0 z-10 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3" role="group" aria-label={t('allAreas')}>
          <button className={chip(!area)} aria-pressed={!area} onClick={() => pickArea('')}>{t('allAreas')} <span className="opacity-70">{data.length}</span></button>
          {areas.map(([a, n]) => (
            <button key={a} className={chip(area === a)} aria-pressed={area === a} onClick={() => pickArea(a)}>{a} <span className="opacity-70">{n}</span></button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <p className="mb-2 text-sm text-ink-3" aria-live="polite">{shown} {t('shops')}</p>
        {shown === 0 && <p className="panel p-6">{t('noMatch')}</p>}
        {groups.map(([a, list]) => {
          // A long page of 276 shops is hard to scan: show the best six per area until asked.
          const all = !!q || !!area || open.has(a) || list.length <= PER_AREA + 2
          return (
            <section key={a} className="mt-6">
              <h2 className="wide mb-3 text-lg font-bold">{a} <span className="font-normal text-ink-3">{list.length}</span></h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(all ? list : list.slice(0, PER_AREA)).map(c => <ChangerCard key={c.id} c={c} />)}
              </div>
              {!all && (
                <button className="btn btn-quiet mt-3 rounded-xl px-4 py-2 text-sm font-semibold"
                  onClick={() => setOpen(new Set(open).add(a))}>
                  {t('showAll')} {list.length}
                </button>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
