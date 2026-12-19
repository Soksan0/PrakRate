import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

// Khmer strings are a first draft and need review by a native speaker before public launch.
const en = {
  tagline: 'Compare exchange rates across Phnom Penh banks and money changers',
  heroTitle: 'Find the best exchange rate in Phnom Penh',
  heroSub: 'See how much you actually get, ranked across banks and money changers, with every rate’s source and age.',
  youHave: 'You have', youWant: 'You want', amount: 'Amount', swap: 'Swap currencies',
  cash: 'Cash', transfer: 'Bank transfer', any: 'Any', search: 'Compare rates',
  popular: 'Popular exchanges', demoBanner: 'Prototype with DEMO data. Rates are simulated, not real offers.',
  demoBannerMore: 'Do not use them to make real decisions.',
  results: 'results', bestDeal: 'Best deal', youGet: 'You get', vsBest: 'vs best', vsMid: 'vs mid-market',
  rateUsed: 'Rate used', providerBuys: 'provider buys', providerSells: 'provider sells',
  updated: 'Updated', sortBest: 'Best payout', sortFresh: 'Most recent',
  filters: 'Filters', txnType: 'Transaction', providerType: 'Provider type', bank: 'Bank', changer: 'Money changer',
  allTypes: 'All', notRanked: 'Not in ranking', notRankedWhy: 'These quotes are shown for transparency but excluded from the ranking.',
  noPair: 'No provider quotes this currency pair directly.', noResults: 'No current quotes match these filters.',
  midMarket: 'Mid-market', nbcRef: 'NBC reference (demo)', reference: 'Reference rates',
  referenceNote: 'Reference rates are not available to customers at a counter; they show how far a provider’s rate is from the market.',
  fresh: 'Fresh', stale: 'Stale', expired: 'Expired',
  v_demo: 'Demo data', v_community: 'Community-reported', v_indicative: 'Indicative only',
  v_provider_confirmed: 'Provider-confirmed', v_auto_authorized: 'Authorized source',
  r_expired: 'Expired: too old to rank', r_indicative_only: 'Indicative only: not a confirmed offer',
  r_below_minimum: 'Below the minimum amount', r_above_maximum: 'Above the maximum amount',
  r_fees_exceed_amount: 'Fees exceed the amount', r_invalid_amount: 'Enter an amount', r_pair_mismatch: 'Pair not offered',
  fee: 'Fee', min: 'Min.', viewDetails: 'Details', branches: 'Branches', branch: 'branch', branchesN: 'branches',
  back: 'Back to results', yourExchange: 'Your exchange', allRates: 'All rates', buy: 'We buy', sell: 'We sell',
  buyHelp: 'Provider buys the base currency from you', sellHelp: 'Provider sells the base currency to you',
  priceHistory: 'Price history', showTable: 'Show table', showChart: 'Show chart', date: 'Date',
  locations: 'Locations', openInMaps: 'Open in Google Maps', directions: 'Directions', hours: 'Hours',
  contact: 'Contact', website: 'Website', currencies: 'Currencies', source: 'Source', collected: 'Collected',
  verification: 'Verification', dataQuality: 'Data & verification', approxLocation: 'Approximate demo location, not verified.',
  licenceNote: 'Listing does not mean PrakRate has verified this provider’s licence.',
  disclaimer: 'PrakRate is an independent information service. It is not a money changer, does not hold funds or execute exchanges, and is not affiliated with the National Bank of Cambodia. Rates are estimates; confirm with the provider before exchanging.',
  admin: 'Data health', adminSub: 'Read-only operations view: source runs, stale and expired quotes, coverage.',
  adapter: 'Source', status: 'Status', ok: 'OK', failed: 'Failed', disabled: 'Disabled', ranAt: 'Ran at', error: 'Note',
  coverage: 'Coverage', quotes: 'Quotes', generated: 'Data generated', loading: 'Loading rates…',
  loadError: 'Could not load rate data.', allExpired: 'All quotes are older than their validity window. Data may not have been refreshed since',
  provider: 'Provider', pair: 'Pair', age: 'Age', home: 'Home', language: 'ភាសាខ្មែរ',
  range: 'Range', d7: '7D', d30: '30D', d60: '60D', at: 'at', perUnit: 'per',
  spread: 'Spread', spreadHelp: 'Gap between sell and buy rate. Smaller usually means fairer pricing.',
}
type Dict = typeof en
const km: Dict = {
  tagline: 'ប្រៀបធៀបអត្រាប្តូរប្រាក់ ពីធនាគារ និងអ្នកប្តូរប្រាក់នៅភ្នំពេញ',
  heroTitle: 'ស្វែងរកអត្រាប្តូរប្រាក់ល្អបំផុតនៅភ្នំពេញ',
  heroSub: 'មើលចំនួនទឹកប្រាក់ដែលអ្នកនឹងទទួលបានពិតប្រាកដ តម្រៀបពីធនាគារ និងអ្នកប្តូរប្រាក់ ជាមួយប្រភព និងពេលវេលានៃអត្រានីមួយៗ។',
  youHave: 'អ្នកមាន', youWant: 'អ្នកចង់បាន', amount: 'ចំនួន', swap: 'ប្តូររូបិយប័ណ្ណ',
  cash: 'សាច់ប្រាក់', transfer: 'ផ្ទេរតាមធនាគារ', any: 'ទាំងអស់', search: 'ប្រៀបធៀបអត្រា',
  popular: 'ការប្តូរប្រាក់ពេញនិយម', demoBanner: 'គំរូសាកល្បង ប្រើទិន្នន័យសាកល្បង។ អត្រាទាំងនេះមិនមែនជាការផ្តល់ជូនពិតទេ។',
  demoBannerMore: 'សូមកុំប្រើវាសម្រាប់ការសម្រេចចិត្តពិតប្រាកដ។',
  results: 'លទ្ធផល', bestDeal: 'ល្អបំផុត', youGet: 'អ្នកទទួលបាន', vsBest: 'ធៀបនឹងល្អបំផុត', vsMid: 'ធៀបនឹងអត្រាកណ្តាលទីផ្សារ',
  rateUsed: 'អត្រាដែលប្រើ', providerBuys: 'អ្នកផ្តល់សេវាទិញ', providerSells: 'អ្នកផ្តល់សេវាលក់',
  updated: 'ធ្វើបច្ចុប្បន្នភាព', sortBest: 'ទទួលបានច្រើនបំផុត', sortFresh: 'ថ្មីបំផុត',
  filters: 'តម្រង', txnType: 'ប្រតិបត្តិការ', providerType: 'ប្រភេទអ្នកផ្តល់សេវា', bank: 'ធនាគារ', changer: 'អ្នកប្តូរប្រាក់',
  allTypes: 'ទាំងអស់', notRanked: 'មិនបានដាក់ចំណាត់ថ្នាក់', notRankedWhy: 'អត្រាទាំងនេះបង្ហាញដើម្បីតម្លាភាព ប៉ុន្តែមិនរាប់បញ្ចូលក្នុងចំណាត់ថ្នាក់ទេ។',
  noPair: 'មិនមានអ្នកផ្តល់សេវាណាដែលផ្តល់អត្រាសម្រាប់គូរូបិយប័ណ្ណនេះដោយផ្ទាល់ទេ។', noResults: 'មិនមានអត្រាបច្ចុប្បន្នដែលត្រូវនឹងតម្រងទាំងនេះទេ។',
  midMarket: 'អត្រាកណ្តាលទីផ្សារ', nbcRef: 'អត្រាយោង ធ.ជ.ក (សាកល្បង)', reference: 'អត្រាយោង',
  referenceNote: 'អត្រាយោងមិនមែនជាអត្រាដែលអតិថិជនអាចប្តូរនៅបញ្ជរទេ វាបង្ហាញថាអត្រារបស់អ្នកផ្តល់សេវាឃ្លាតពីទីផ្សារប៉ុណ្ណា។',
  fresh: 'ថ្មី', stale: 'ចាស់', expired: 'ផុតកំណត់',
  v_demo: 'ទិន្នន័យសាកល្បង', v_community: 'រាយការណ៍ដោយសហគមន៍', v_indicative: 'សម្រាប់ជាការណែនាំប៉ុណ្ណោះ',
  v_provider_confirmed: 'បញ្ជាក់ដោយអ្នកផ្តល់សេវា', v_auto_authorized: 'ប្រភពមានការអនុញ្ញាត',
  r_expired: 'ផុតកំណត់៖ ចាស់ពេកមិនអាចដាក់ចំណាត់ថ្នាក់', r_indicative_only: 'សម្រាប់ជាការណែនាំ៖ មិនមែនជាការផ្តល់ជូនដែលបានបញ្ជាក់',
  r_below_minimum: 'តិចជាងចំនួនអប្បបរមា', r_above_maximum: 'លើសចំនួនអតិបរមា',
  r_fees_exceed_amount: 'កម្រៃលើសចំនួនទឹកប្រាក់', r_invalid_amount: 'សូមបញ្ចូលចំនួន', r_pair_mismatch: 'មិនផ្តល់គូនេះ',
  fee: 'កម្រៃ', min: 'អប្បបរមា', viewDetails: 'ព័ត៌មានលម្អិត', branches: 'សាខា', branch: 'សាខា', branchesN: 'សាខា',
  back: 'ត្រឡប់ទៅលទ្ធផល', yourExchange: 'ការប្តូររបស់អ្នក', allRates: 'អត្រាទាំងអស់', buy: 'យើងទិញ', sell: 'យើងលក់',
  buyHelp: 'អ្នកផ្តល់សេវាទិញរូបិយប័ណ្ណគោលពីអ្នក', sellHelp: 'អ្នកផ្តល់សេវាលក់រូបិយប័ណ្ណគោលឱ្យអ្នក',
  priceHistory: 'ប្រវត្តិអត្រា', showTable: 'បង្ហាញតារាង', showChart: 'បង្ហាញក្រាហ្វ', date: 'កាលបរិច្ឆេទ',
  locations: 'ទីតាំង', openInMaps: 'បើកក្នុង Google Maps', directions: 'ផ្លូវទៅ', hours: 'ម៉ោងធ្វើការ',
  contact: 'ទំនាក់ទំនង', website: 'គេហទំព័រ', currencies: 'រូបិយប័ណ្ណ', source: 'ប្រភព', collected: 'ប្រមូលនៅ',
  verification: 'ការផ្ទៀងផ្ទាត់', dataQuality: 'ទិន្នន័យ និងការផ្ទៀងផ្ទាត់', approxLocation: 'ទីតាំងសាកល្បងប្រហាក់ប្រហែល មិនទាន់ផ្ទៀងផ្ទាត់។',
  licenceNote: 'ការចុះបញ្ជីមិនមានន័យថា PrakRate បានផ្ទៀងផ្ទាត់អាជ្ញាប័ណ្ណរបស់អ្នកផ្តល់សេវានេះទេ។',
  disclaimer: 'PrakRate គឺជាសេវាព័ត៌មានឯករាជ្យ។ វាមិនមែនជាអ្នកប្តូរប្រាក់ មិនរក្សាទុកមូលនិធិ ឬធ្វើប្រតិបត្តិការប្តូរប្រាក់ ហើយមិនមានទំនាក់ទំនងជាមួយធនាគារជាតិនៃកម្ពុជាទេ។ អត្រាគឺជាការប៉ាន់ស្មាន សូមបញ្ជាក់ជាមួយអ្នកផ្តល់សេវាមុនពេលប្តូរ។',
  admin: 'សុខភាពទិន្នន័យ', adminSub: 'ទិដ្ឋភាពប្រតិបត្តិការ (អានប៉ុណ្ណោះ)៖ ប្រភព អត្រាចាស់ និងផុតកំណត់ ការគ្របដណ្តប់។',
  adapter: 'ប្រភព', status: 'ស្ថានភាព', ok: 'ដំណើរការ', failed: 'បរាជ័យ', disabled: 'បិទ', ranAt: 'ដំណើរការនៅ', error: 'កំណត់ចំណាំ',
  coverage: 'ការគ្របដណ្តប់', quotes: 'អត្រា', generated: 'ទិន្នន័យបង្កើតនៅ', loading: 'កំពុងផ្ទុកអត្រា…',
  loadError: 'មិនអាចផ្ទុកទិន្នន័យអត្រាបានទេ។', allExpired: 'អត្រាទាំងអស់ចាស់ជាងរយៈពេលសុពលភាព។ ទិន្នន័យប្រហែលមិនបានធ្វើបច្ចុប្បន្នភាពតាំងពី',
  provider: 'អ្នកផ្តល់សេវា', pair: 'គូ', age: 'អាយុ', home: 'ទំព័រដើម', language: 'English',
  range: 'រយៈពេល', d7: '៧ថ្ងៃ', d30: '៣០ថ្ងៃ', d60: '៦០ថ្ងៃ', at: 'នៅ', perUnit: 'ក្នុង',
  spread: 'គម្លាត', spreadHelp: 'គម្លាតរវាងអត្រាលក់ និងអត្រាទិញ។ គម្លាតតូចជាធម្មតាមានន័យថាតម្លៃយុត្តិធម៌ជាង។',
}
export type Key = keyof Dict
type Lang = 'en' | 'km'
const Ctx = createContext<{ lang: Lang; t: (k: Key) => string; toggle: () => void }>(null!)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'en')
  useEffect(() => { localStorage.setItem('lang', lang); document.documentElement.lang = lang }, [lang])
  const dict = lang === 'km' ? km : en
  return <Ctx.Provider value={{ lang, t: k => dict[k] ?? en[k], toggle: () => setLang(l => (l === 'en' ? 'km' : 'en')) }}>
    {children}</Ctx.Provider>
}
export const useI18n = () => useContext(Ctx)
