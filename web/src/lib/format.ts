import { decimals } from './compare'

export const CURRENCIES: Record<string, { en: string; km: string }> = {
  USD: { en: 'US dollar', km: 'ដុល្លារអាមេរិក' }, KHR: { en: 'Cambodian riel', km: 'រៀល' },
  THB: { en: 'Thai baht', km: 'បាតថៃ' }, VND: { en: 'Vietnamese dong', km: 'ដុងវៀតណាម' },
  CNY: { en: 'Chinese yuan', km: 'យ័នចិន' }, EUR: { en: 'Euro', km: 'អឺរ៉ូ' },
  SGD: { en: 'Singapore dollar', km: 'ដុល្លារសិង្ហបុរី' }, JPY: { en: 'Japanese yen', km: 'យេនជប៉ុន' },
  KRW: { en: 'South Korean won', km: 'វ៉ុនកូរ៉េ' }, GBP: { en: 'British pound', km: 'ផោនអង់គ្លេស' },
  AUD: { en: 'Australian dollar', km: 'ដុល្លារអូស្ត្រាលី' }, MYR: { en: 'Malaysian ringgit', km: 'រីងហ្គីតម៉ាឡេស៊ី' },
  HKD: { en: 'Hong Kong dollar', km: 'ដុល្លារហុងកុង' }, TWD: { en: 'Taiwan dollar', km: 'ដុល្លារតៃវ៉ាន់' },
  LAK: { en: 'Lao kip', km: 'គីបឡាវ' }, CAD: { en: 'Canadian dollar', km: 'ដុល្លារកាណាដា' },
  PHP: { en: 'Philippine peso', km: 'ប៉េសូហ្វីលីពីន' }, IDR: { en: 'Indonesian rupiah', km: 'រូពីឥណ្ឌូណេស៊ី' },
}

export const money = (v: number, cur: string) => {
  const d = decimals(cur)
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

/** An amount someone typed: no ".00" when it is a whole number. */
export const amount = (v: number, cur: string) =>
  Number.isInteger(v) ? v.toLocaleString('en-US') : money(v, cur)

export const rateNum = (v: number) => {
  const d = v >= 1000 ? 0 : v >= 10 ? 2 : v >= 0.1 ? 4 : 6
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

/** "1 USD = 4,070 KHR", flipped when the number would be tiny ("1 USD = 25,900 VND", not "1 VND = 0.00004 USD"). */
export const rateText = (base: string, quote: string, v: number) =>
  v < 0.1 ? `1 ${quote} = ${rateNum(1 / v)} ${base}` : `1 ${base} = ${rateNum(v)} ${quote}`

export function when(iso: string, withTime: boolean, lang: 'en' | 'km') {
  const d = new Date(iso)
  const day = d.toLocaleDateString(lang === 'km' ? 'km-KH' : 'en-GB',
    { timeZone: 'Asia/Phnom_Penh', weekday: 'short', day: 'numeric', month: 'short' })
  if (!withTime) return day
  const time = d.toLocaleTimeString(lang === 'km' ? 'km-KH' : 'en-US',
    { timeZone: 'Asia/Phnom_Penh', hour: 'numeric', minute: '2-digit' })
  // a no-break space before am/pm keeps "8:20 am" together on narrow screens
  return `${day}, ${time.toLowerCase().replace(/\s(?=[ap]m$)/, '\u00a0')}`
}

export const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }

export const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(2)}%`

export function ago(iso: string, now: number, lang: 'en' | 'km') {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
  const rtf = new Intl.RelativeTimeFormat(lang === 'km' ? 'km' : 'en', { numeric: 'auto', style: 'short' })
  if (min < 60) return rtf.format(-min, 'minute')
  if (min < 48 * 60) return rtf.format(-Math.round(min / 60), 'hour')
  return rtf.format(-Math.round(min / 1440), 'day')
}

/** NBC official rate for 1 base in quote units, from a USD-based table. */
export const nbcRate = (table: Record<string, number> | undefined, base: string, quote: string) =>
  table?.[base] && table?.[quote] ? table[quote] / table[base] : null

/** Directory names carry research notes in brackets; people only need the shop's name. */
export const shopName = (name: string) =>
  name.replace(/\s*\((?:directories|also spelled|Khmer)[^()]*(?:\([^()]*\)[^()]*)*\)/gi, '').trim()

export const initials = (name: string) =>
  name.replace(/\(.*?\)/g, '').split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).map(w => w[0]).join('').slice(0, 2).toUpperCase() || name.slice(0, 1)

export const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
export const mapsDirections = (q: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`
export const mapsEmbed = (q: string) => `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed`
