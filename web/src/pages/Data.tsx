import { useState } from 'react'
import { Check, Clock, External } from '../components/Icons'
import { Loading, LoadError } from '../components/Layout'
import { useRates } from '../lib/data'
import { ago, host } from '../lib/format'
import { useI18n } from '../lib/i18n'

export default function DataPage() {
  const { t, lang } = useI18n()
  const { data, error } = useRates()
  const [now] = useState(() => Date.now())
  if (error) return <LoadError />
  if (!data) return <Loading />

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="wide text-3xl font-extrabold tracking-tight">{t('dataTitle')}</h1>
      <p className="mt-2 text-ink-2">{t('dataIntro')}</p>

      <ul className="panel mt-6 divide-y divide-line">
        {data.meta.sources.map(s => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
            <div className="min-w-0">
              <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold hover:underline">{s.name}<External className="size-3.5 text-ink-3" /></a>
              <p className="text-xs text-ink-3">{host(s.url)}</p>
            </div>
            {s.ok
              ? <span className="chip bg-ok-soft text-ok"><Check className="size-3.5" />{t('lastRead')} {ago(s.read_at, now, lang)}</span>
              : <span className="chip bg-warn-soft text-warn"><Clock className="size-3.5" />{t('couldNotRead')}</span>}
          </li>
        ))}
      </ul>

      <h2 className="wide mt-10 text-xl font-bold">{t('howRanked')}</h2>
      <div className="mt-2 max-w-[68ch] space-y-3 text-ink-2">
        <p>{t('howRanked1')}</p><p>{t('howRanked2')}</p><p>{t('howRanked3')}</p>
      </div>

      {data.meta.not_included.length > 0 && (
        <>
          <h2 className="wide mt-10 text-xl font-bold">{t('notIncluded')}</h2>
          <ul className="mt-3 space-y-2">
            {data.meta.not_included.map(n => (
              <li key={n.name} className="text-ink-2"><span className="font-semibold text-ink">{n.name}.</span> {n.why}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
