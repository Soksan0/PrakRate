import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Guilloche from './Guilloche'
import { useRates } from '../lib/data'
import { when } from '../lib/format'
import { useI18n } from '../lib/i18n'

/** The riel sign ៛ turning between two currencies. The sign is drawn from Kantumruy Pro's outline,
 *  so it needs no font to load. public/favicon.svg is the same mark. */
const RIEL = 'M170 -6Q106 -6 77.0 17.5Q48 41 48 87Q48 132 72.5 154.0Q97 176 146 176H159L120 138V368Q120 394 107.0 406.5Q94 419 70 425V498Q70 551 96.0 578.5Q122 606 173 606H292V478H230Q212 478 212 458V448Q253 436 271.5 417.5Q290 399 290 364V62Q290 -6 170 -6ZM152 50V120Q120 120 120 85Q120 50 152 50ZM38 250V328H352V250Z'

export function Mark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect x=".5" y=".5" width="31" height="31" rx="8" fill="#0d1b4d" stroke="#ffffff" strokeOpacity=".14"/>
      <path d="M7.11 13.62 A9.2 9.2 0 0 1 24.34 12.11" fill="none" stroke="#9db4ff" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M25.41 8.96 L24.72 12.93 L21.24 10.91" fill="none" stroke="#9db4ff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M24.89 18.38 A9.2 9.2 0 0 1 7.66 19.89" fill="none" stroke="#f6c343" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M6.59 23.04 L7.28 19.07 L10.76 21.09" fill="none" stroke="#f6c343" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M26.6 2.9999999999999996 Q26.9328 5.2672 29.200000000000003 5.6 Q26.9328 5.932799999999999 26.6 8.2 Q26.267200000000003 5.932799999999999 24.0 5.6 Q26.267200000000003 5.2672 26.6 2.9999999999999996Z" fill="#f6c343"/>
      <path transform="translate(12.654 21.147) scale(0.01716 -0.01716)" fill="#ffffff" d={RIEL}/>
    </svg>
  )
}

export default function Layout() {
  const { t, toggle, lang } = useI18n()
  const { pathname } = useLocation()
  const { data } = useRates()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const nav = ({ isActive }: { isActive: boolean }) =>
    `btn whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-white/12 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="relative overflow-hidden bg-deep text-white">
        <Guilloche />
        <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
          <Link to="/" className="mr-auto flex items-center gap-2.5 rounded-lg">
            <Mark />
            <span className="wide text-lg font-extrabold tracking-tight">PrakRate</span>
          </Link>
          <nav className="flex items-center gap-1">
            <span className="hidden sm:contents"><NavLink to="/compare" className={nav}>{t('banks')}</NavLink></span>
            <NavLink to="/changers" className={nav}>{t('changers')}</NavLink>
            <button onClick={toggle} title={t('languageName')} lang={lang === 'en' ? 'km' : 'en'}
              className="btn ml-1 rounded-lg border border-white/25 px-3 py-1.5 text-sm font-medium hover:border-white/50 hover:bg-white/10">
              {t('language')}
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1"><Outlet /></main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-ink-2 md:grid-cols-[1fr_auto]">
          <p className="max-w-[68ch]">{t('disclaimer')}</p>
          <div className="space-y-1 md:text-right">
            <Link to="/data" className="font-medium text-royal hover:underline">{t('aboutData')}</Link>
            {data && <p className="text-ink-3">{t('dataAt')}: {when(data.meta.generated_at, true, lang)}</p>}
          </div>
        </div>
      </footer>
    </div>
  )
}

export function Loading() {
  const { t } = useI18n()
  return <div className="mx-auto max-w-6xl px-4 py-24 text-ink-3" role="status">{t('loading')}</div>
}
export function LoadError() {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-6xl px-4 py-24" role="alert">
      <p className="font-semibold">{t('loadError')}</p>
      <button onClick={() => location.reload()} className="btn btn-quiet mt-4 px-4 py-2">{t('reload')}</button>
    </div>
  )
}
