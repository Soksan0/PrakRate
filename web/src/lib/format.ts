import { decimalsFor } from './payout'

export const CURRENCIES: Record<string, { en: string; km: string; symbol: string }> = {
  USD: { en: 'US Dollar', km: 'ដុល្លារអាមេរិក', symbol: '$' },
  KHR: { en: 'Cambodian Riel', km: 'រៀល', symbol: '៛' },
  THB: { en: 'Thai Baht', km: 'បាតថៃ', symbol: '฿' },
  VND: { en: 'Vietnamese Dong', km: 'ដុងវៀតណាម', symbol: '₫' },
  SGD: { en: 'Singapore Dollar', km: 'ដុល្លារសិង្ហបុរី', symbol: 'S$' },
  EUR: { en: 'Euro', km: 'អឺរ៉ូ', symbol: '€' },
}

export function money(v: number, cur: string): string {
  const d = decimalsFor(cur)
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

/** Rates need more precision than amounts: VND/KHR is ~0.15. */
export function rate(v: number): string {
  const d = v >= 1000 ? 0 : v >= 10 ? 2 : v >= 0.1 ? 4 : 6
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

export function relTime(iso: string, now: Date, lang: string): string {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60000)
  const rtf = new Intl.RelativeTimeFormat(lang === 'km' ? 'km' : 'en', { numeric: 'auto', style: 'short' })
  if (Math.abs(mins) < 60) return rtf.format(-mins, 'minute')
  const h = Math.round(mins / 60)
  if (Math.abs(h) < 48) return rtf.format(-h, 'hour')
  return rtf.format(-Math.round(h / 24), 'day')
}

export function dateTime(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(lang === 'km' ? 'km-KH' : 'en-GB', {
    timeZone: 'Asia/Phnom_Penh', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

export function pct(v: number): string {
  const s = (v * 100).toFixed(2)
  return v > 0 ? `+${s}%` : `${s}%`
}
