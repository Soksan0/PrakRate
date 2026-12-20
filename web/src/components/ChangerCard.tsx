import { useState } from 'react'
import type { Changer } from '../lib/data'
import { mapsDirections, mapsSearch, shopName } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { findPhone, lookupEnabled, type Found } from '../lib/places'
import { Globe, MapPin, Navigate, Phone, Send } from './Icons'

/** Logos found on each business's own website. Most shops have none, so the card then has no logo. */
const LOGOS: [RegExp, string][] = [[/EMC Currency/i, 'emc'], [/Chhay\s?Vann/i, 'chhayvann'], [/Canadia Bank/i, 'canadia']]
const logoFor = (c: Changer) => LOGOS.find(([re]) => re.test(c.brand) || re.test(c.name))?.[1]

const icon = (kind: string) => (kind === 'phone' ? Phone : kind === 'telegram' ? Send : Globe)

export default function ChangerCard({ c }: { c: Changer }) {
  const { t } = useI18n()
  const logo = logoFor(c)
  const [logoBroken, setLogoBroken] = useState(false)
  const phone = c.contacts.find(k => k.kind === 'phone')
  const others = c.contacts.filter(k => k.kind !== 'phone')
  // Shops without a saved number can look one up on Google when the visitor asks; nothing is stored.
  const [lookup, setLookup] = useState<'idle' | 'busy' | 'none' | 'failed' | Found>('idle')
  const find = () => { setLookup('busy'); findPhone(c).then(f => setLookup(f ?? 'none'), () => setLookup('failed')) }
  return (
    <article className="panel relative flex flex-col p-4">
      {logo && !logoBroken && (
        <img src={`./logos/changers/${logo}.png`} alt="" width={40} height={40} loading="lazy" onError={() => setLogoBroken(true)}
          className="absolute top-3 right-3 size-10 rounded-lg bg-white object-contain ring-1 ring-black/10" />
      )}
      <h3 className={`font-semibold leading-snug ${logo && !logoBroken ? 'pr-12' : ''}`}>{shopName(c.name)}</h3>
      <p className={`mt-1 flex gap-1.5 text-sm text-ink-2 ${logo && !logoBroken ? 'pr-12' : ''}`}>
        <MapPin className="mt-0.5 size-4 shrink-0 text-ink-3" />
        <span>{c.address}{c.area !== 'Area not known' && <span className="text-ink-3">, {c.area}</span>}</span>
      </p>
      {!c.address_verified && <p className="mt-1 pl-5.5 text-xs text-ink-3">{t('unchecked')}</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        {phone && (
          <a href={phone.url} className="btn btn-primary px-3 py-1.5 text-sm"><Phone className="size-4" />{phone.label}</a>
        )}
        {!phone && lookupEnabled && (typeof lookup === 'object' ? (
          <a href={lookup.tel} className="btn btn-primary px-3 py-1.5 text-sm"><Phone className="size-4" />{lookup.phone}</a>
        ) : lookup === 'none' ? (
          <span className="px-1 py-1.5 text-sm text-ink-3">{t('noPhone')}</span>
        ) : (
          <button type="button" onClick={find} disabled={lookup === 'busy'} className="btn btn-quiet px-3 py-1.5 text-sm">
            <Phone className="size-4" />{lookup === 'busy' ? t('finding') : lookup === 'failed' ? t('tryAgain') : t('findPhone')}
          </button>
        ))}
        <a href={mapsDirections(c.maps_query)} target="_blank" rel="noreferrer" className="btn btn-quiet px-3 py-1.5 text-sm">
          <Navigate className="size-4" />{t('directions')}
        </a>
        <a href={mapsSearch(c.maps_query)} target="_blank" rel="noreferrer" className="btn btn-quiet px-3 py-1.5 text-sm font-semibold text-royal">
          <MapPin className="size-4" />{t('seeOnMaps')}
        </a>
        {others.map(k => {
          const I = icon(k.kind)
          return <a key={k.url} href={k.url} target="_blank" rel="noreferrer" className="btn btn-ghost px-2.5 py-1.5 text-sm"><I className="size-4" />{k.label}</a>
        })}
      </div>
    </article>
  )
}

/** Shops worth calling first: a phone number, then a checked address. */
export const topPicks = (all: Changer[], n = 6) =>
  [...all].filter(c => c.contacts.length || c.address_verified)
    .sort((a, b) => Number(!!b.contacts.find(k => k.kind === 'phone')) - Number(!!a.contacts.find(k => k.kind === 'phone'))
      || b.contacts.length - a.contacts.length || Number(b.address_verified) - Number(a.address_verified))
    .filter((c, i, list) => list.findIndex(x => x.brand === c.brand) === i) // one branch per company
    .slice(0, n)
