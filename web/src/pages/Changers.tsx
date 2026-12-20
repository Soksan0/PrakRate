import { useMemo, useState } from 'react'
import ChangerCard from '../components/ChangerCard'
import Guilloche from '../components/Guilloche'
import { Search } from '../components/Icons'
import { Loading, LoadError } from '../components/Layout'
import { useChangers, type Changer } from '../lib/data'
import { useI18n } from '../lib/i18n'

const PER_AREA = 6

// Categories for the filter chips and headings. A shop is placed by what it says about itself, in this order:
// 1. its name (e.g. "Ly Hour Exchange, Toul Tompoung Branch"), 2. the area label on its card,
// 3. the Khan in its address, 4. the sangkat in its address. Anything else is Other.
// Matching ignores spaces, case and accents, and tolerates one wrong letter, so spelling variants
// ("Tompoung", "Tum Poung", "Tumpung") land in the same place.
const ZONES = ['BKK', 'Daun Penh', '7 Makara', 'Chamkar Mon', 'Tuol Kork', 'Tuol Tumpung', 'Orussey & Olympic', 'Russey Keo',
  'Sen Sok', 'Chbar Ampov', 'Meanchey', 'Por Senchey', 'Chroy Changvar', 'Other']
const KEYWORDS: [string, string[]][] = [
  ['BKK', ['bkk', 'boeungkengkang', 'boengkengkang', 'beongkengkang']],
  ['Daun Penh', ['daunpenh', 'dounpenh', 'centralmarket']],
  ['7 Makara', ['7makara', 'prampimakara']],
  ['Chamkar Mon', ['chamkarmon', 'chamkarmorn', 'russianmarket']],
  ['Tuol Kork', ['toulkork', 'tuolkork', 'tuolkok']],
  ['Tuol Tumpung', ['toultompoung', 'toultumpoung', 'tuoltumpung', 'toultumpong', 'tuoltompong']],
  ['Orussey & Olympic', ['orussey', 'olympic']],
  ['Russey Keo', ['russeykeo']],
  ['Sen Sok', ['sensok']],
  ['Chbar Ampov', ['chbarampov', 'chbarampeou', 'chbarampeau', 'chbarampou']],
  ['Meanchey', ['meanchey', 'steungmeanchey', 'stungmeanchey']],
  ['Por Senchey', ['porsenchey', 'pursenchey', 'pochentong']],
  ['Chroy Changvar', ['chroychangvar', 'chroychangwar']],
]
/** Sangkat names that only occur in one district. */
const SANGKAT: [string, string][] = [
  ['beongkengkang', 'BKK'], ['boengkengkang', 'BKK'], ['boeungkengkang', 'BKK'], ['phsarthmey', 'Daun Penh'],
  ['toultumpoung', 'Chamkar Mon'], ['toultompoung', 'Chamkar Mon'], ['chrangchamres', 'Russey Keo'],
  ['chakangre', 'Meanchey'], ['chbarampeou', 'Chbar Ampov'],
]
const squash = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
/** True when a and b differ by at most one inserted, deleted or changed letter. */
const oneOff = (a: string, b: string) => {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1)
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}
/** 0 when text contains key, 1 when it contains something one letter off (keys of 6+ letters), else Infinity. */
const closeness = (text: string, key: string) => {
  if (text.includes(key)) return 0
  if (key.length < 6) return Infinity
  for (let i = 0; i < text.length; i++)
    for (const len of [key.length - 1, key.length, key.length + 1]) if (oneOff(text.slice(i, i + len), key)) return 1
  return Infinity
}
const matchZone = (raw: string): string | null => {
  const text = squash(raw)
  let best = Infinity
  let zone: string | null = null
  for (const [z, keys] of KEYWORDS) for (const k of keys) {
    const d = closeness(text, k)
    if (d < best) { best = d; zone = z }
  }
  return zone
}
const matchSangkat = (raw: string): string | null => {
  const text = squash(raw)
  let best = Infinity
  let zone: string | null = null
  for (const [k, z] of SANGKAT) { const d = closeness(text, k); if (d < best) { best = d; zone = z } }
  return zone
}
const zoneCache = new Map<string, string>()
/** Category for one shop. */
const zoneOf = (c: Changer) => {
  const hit = zoneCache.get(c.id)
  if (hit) return hit
  const khan = /khan\s+([^,]+)/i.exec(c.address)?.[1]
  const sangkat = /sangkat\s+([^,]+)/i.exec(c.address)?.[1]
  const z = matchZone(c.name) ?? matchZone(c.area) ?? (khan ? matchZone(khan) : null) ?? (sangkat ? matchSangkat(sangkat) : null) ?? 'Other'
  zoneCache.set(c.id, z)
  return z
}

export default function Changers() {
  const { t } = useI18n()
  const { data, error } = useChangers()
  const [q, setQ] = useState('')
  const [area, setArea] = useState<string>(() => { try { return sessionStorage.getItem('area') ?? '' } catch { return '' } })
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const pickArea = (a: string) => { setArea(a); try { sessionStorage.setItem('area', a) } catch { /* storage blocked */ } }

  const areas = useMemo(() => {
    const n = new Map<string, number>()
    for (const c of data ?? []) n.set(zoneOf(c), (n.get(zoneOf(c)) ?? 0) + 1)
    return ZONES.filter(z => n.has(z)).map(z => [z, n.get(z) ?? 0] as [string, number])
  }, [data])

  // A saved area that no longer exists (after an area rename) would hide every shop, so ignore it.
  const activeArea = areas.some(([a]) => a === area) ? area : ''
  const groups = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const hit = (c: Changer) => (!activeArea || zoneOf(c) === activeArea) &&
      words.every(w => `${c.name} ${c.address} ${c.area}`.toLowerCase().includes(w))
    const g = new Map<string, Changer[]>()
    for (const c of data ?? []) if (hit(c)) g.set(zoneOf(c), [...(g.get(zoneOf(c)) ?? []), c])
    // shops with a phone or a checked address first within each area
    for (const list of g.values()) list.sort((a, b) => b.contacts.length - a.contacts.length || Number(b.address_verified) - Number(a.address_verified))
    return [...g].sort(([a], [b]) => ZONES.indexOf(a) - ZONES.indexOf(b))
  }, [data, q, activeArea])

  if (error) return <LoadError />
  if (!data) return <Loading />
  const shown = groups.reduce((n, [, l]) => n + l.length, 0)
  // counts inside a chip: fixed colours instead of opacity, so they keep 4.5:1 on both chip styles
  const count = (on: boolean) => (on ? 'text-white/90' : 'text-ink-3')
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
          <button className={chip(!activeArea)} aria-pressed={!activeArea} onClick={() => pickArea('')}>{t('allAreas')} <span className={count(!activeArea)}>{data.length}</span></button>
          {areas.map(([a, n]) => (
            <button key={a} className={chip(activeArea === a)} aria-pressed={activeArea === a} onClick={() => pickArea(a)}>{a} <span className={count(activeArea === a)}>{n}</span></button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <p className="mb-2 text-sm text-ink-3" aria-live="polite">{shown} {shown === 1 ? t('shop') : t('shops')}</p>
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
