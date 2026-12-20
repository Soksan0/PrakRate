import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { rateNum as fmtRate } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { Chart, Table } from './Icons'

export interface Series { id: string; label: string; color: string; dash?: string; points: { t: number; v: number }[] }

// Lines differ by colour and by dash, and carry direct end labels plus a table view.
export const SERIES_COLORS = { buy: '#2447d6', sell: '#0f8a8a', nbc: '#b07800' }

const M = { top: 16, right: 76, bottom: 28, left: 56 }
const H = 280

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min || Math.abs(max) || 1
  const step0 = span / count
  const mag = 10 ** Math.floor(Math.log10(step0))
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0)!
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Number(v.toPrecision(12)))
  return out
}
const dayKey = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' })

export default function HistoryChart({ series, caption }: { series: Series[]; caption: string }) {
  const { t, lang } = useI18n()
  const wrap = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(640)
  const [hover, setHover] = useState<string | null>(null)
  const [table, setTable] = useState(false)

  // The chart is as wide as its box. It is measured before the first paint, so it never flashes at a default
  // width, and a 300px minimum used to make the bank page wider than a 320px phone.
  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const fit = (width: number) => setW(Math.max(160, width))
    fit(el.getBoundingClientRect().width)
    const ro = new ResizeObserver(([e]) => fit(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const g = useMemo(() => {
    const pts = series.flatMap(s => s.points)
    if (!pts.length) return null
    const tMin = Math.min(...pts.map(p => p.t)), tMax = Math.max(...pts.map(p => p.t))
    let vMin = Math.min(...pts.map(p => p.v)), vMax = Math.max(...pts.map(p => p.v))
    const pad = (vMax - vMin) * 0.08 || vMax * 0.001
    vMin -= pad; vMax += pad
    const iw = w - M.left - M.right, ih = H - M.top - M.bottom
    const x = (tt: number) => M.left + ((tt - tMin) / (tMax - tMin || 1)) * iw
    const y = (v: number) => M.top + (1 - (v - vMin) / (vMax - vMin)) * ih
    const yTicks = niceTicks(vMin, vMax, 5)
    const days = [...new Set(pts.map(p => dayKey(p.t)))].sort()
    const xTickCount = Math.max(2, Math.min(6, Math.floor(iw / 110)))
    const xTicks = Array.from({ length: xTickCount }, (_, i) => tMin + ((tMax - tMin) * i) / (xTickCount - 1))
    // per-day lookup: last point of each series on that day
    const byDay: Record<string, Record<string, { t: number; v: number }>> = {}
    for (const s of series) for (const p of s.points) (byDay[dayKey(p.t)] ??= {})[s.id] = p
    // direct end labels, nudged apart to avoid collisions
    const ends = series.filter(s => s.points.length).map(s => ({ s, y: y(s.points[s.points.length - 1].v) }))
      .sort((a, b) => a.y - b.y)
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14
    return { x, y, yTicks, xTicks, days, byDay, ends, iw, ih }
  }, [series, w])

  if (!g) return <p className="text-sm text-ink-3">—</p>

  const fmtDay = (tt: number) => new Date(tt).toLocaleDateString(lang === 'km' ? 'km-KH' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Phnom_Penh' })

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect()
    const px = e.clientX - rect.left
    let best = g!.days[0], bd = Infinity
    for (const d of g!.days) {
      const p = Object.values(g!.byDay[d])[0]
      const dx = Math.abs(g!.x(p.t) - px)
      if (dx < bd) { bd = dx; best = d }
    }
    setHover(best)
  }

  const hov = hover ? g.byDay[hover] : null
  const hovX = hov ? g.x(Object.values(hov)[0].t) : 0

  return (
    <figure>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="Legend">
          {series.map(s => (
            <li key={s.id} className="flex items-center gap-1.5">
              <svg width="18" height="6" aria-hidden><line x1="1" y1="3" x2="17" y2="3" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} strokeLinecap="round" /></svg>
              {s.label}
            </li>
          ))}
        </ul>
        <button onClick={() => setTable(v => !v)} className="btn btn-quiet rounded-lg px-2.5 py-1 text-xs">
          {table ? <Chart className="size-3.5" /> : <Table className="size-3.5" />}{t(table ? 'showChart' : 'showTable')}
        </button>
      </div>

      {table ? (
        <div className="max-h-72 overflow-auto rounded-xl border border-line">
          <table className="w-full text-sm num">
            <thead className="sticky top-0 bg-paper text-left text-xs text-ink-3">
              <tr><th className="px-3 py-2">{t('date')}</th>{series.map(s => <th key={s.id} className="px-3 py-2 text-right">{s.label}</th>)}</tr>
            </thead>
            <tbody>
              {[...g.days].reverse().map(d => (
                <tr key={d} className="border-t border-line">
                  <td className="px-3 py-1.5 text-ink-2">{d}</td>
                  {series.map(s => <td key={s.id} className="px-3 py-1.5 text-right">{g.byDay[d][s.id] ? fmtRate(g.byDay[d][s.id].v) : '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={wrap} className="relative">
          <svg width={w} height={H} role="img" aria-label={caption} className="block overflow-visible select-none">
            {g.yTicks.map(v => (
              <g key={v}>
                <line x1={M.left} x2={M.left + g.iw} y1={g.y(v)} y2={g.y(v)} stroke="#dde3ef" />
                <text x={M.left - 8} y={g.y(v)} dy="0.32em" textAnchor="end" fontSize="11" fill="#6b7491" className="num">{fmtRate(v)}</text>
              </g>
            ))}
            {g.xTicks.map((tt, i) => (
              <text key={i} x={g.x(tt)} y={H - 8} textAnchor={i === 0 ? 'start' : i === g.xTicks.length - 1 ? 'end' : 'middle'} fontSize="11" fill="#6b7491">{fmtDay(tt)}</text>
            ))}
            {series.map(s => (
              <path key={s.id} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round"
                d={s.points.map((p, i) => `${i ? 'L' : 'M'}${g.x(p.t).toFixed(1)},${g.y(p.v).toFixed(1)}`).join('')} />
            ))}
            {g.ends.map(({ s, y }) => {
              const p = s.points[s.points.length - 1]
              return (
                <g key={s.id}>
                  <circle cx={g.x(p.t)} cy={g.y(p.v)} r={4} fill={s.color} stroke="#fff" strokeWidth={2} />
                  <text x={M.left + g.iw + 8} y={y} dy="0.32em" fontSize="11" fill="#0e1630" fontWeight={600} className="num">{fmtRate(p.v)}</text>
                </g>
              )
            })}
            {hov && (
              <g pointerEvents="none">
                <line x1={hovX} x2={hovX} y1={M.top} y2={M.top + g.ih} stroke="#6b7491" strokeDasharray="3 3" />
                {series.map(s => hov[s.id] && <circle key={s.id} cx={g.x(hov[s.id].t)} cy={g.y(hov[s.id].v)} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} />)}
              </g>
            )}
            <rect x={M.left} y={M.top} width={g.iw} height={g.ih} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
          </svg>
          {hov && (
            <div className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-xl border border-line bg-white/95 p-2.5 text-xs shadow-lg"
              style={{ left: Math.min(Math.max(hovX + 12, 0), w - 190) }}>
              <p className="mb-1 font-semibold text-ink">{fmtDay(Object.values(hov)[0].t)}</p>
              {series.map(s => hov[s.id] && (
                <p key={s.id} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-ink-2"><span className="inline-block size-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
                  <span className="font-semibold num text-ink">{fmtRate(hov[s.id].v)}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
      <figcaption className="mt-2 text-xs text-ink-3">{caption}</figcaption>
    </figure>
  )
}
