import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Guilloche from './Guilloche'
import { useRates } from '../lib/data'
import { when } from '../lib/format'
import { useI18n } from '../lib/i18n'

/** The riel sign ៛ turning between two currencies. The sign is drawn from Kantumruy Pro's outline,
 *  so it needs no font to load. public/favicon.svg is the same mark. */
const RIEL = 'M170 -6Q106 -6 77.0 17.5Q48 41 48 87Q48 132 72.5 154.0Q97 176 146 176H159L120 138V368Q120 394 107.0 406.5Q94 419 70 425V498Q70 551 96.0 578.5Q122 606 173 606H292V478H230Q212 478 212 458V448Q253 436 271.5 417.5Q290 399 290 364V62Q290 -6 170 -6ZM152 50V120Q120 120 120 85Q120 50 152 50ZM38 250V328H352V250Z'

/** Small flag for the language button: drawn as SVG so it shows on every device (flag emoji do not on Windows). */
function Flag({ code }: { code: 'km' | 'en' }) {
  const cls = 'h-4 w-6 shrink-0 rounded-[3px] ring-1 ring-white/30'
  return code === 'km' ? (
    <svg viewBox="0 0 30 20" className={cls} aria-hidden="true">
      <rect width="30" height="20" fill="#032EA1" />
      <rect y="5" width="30" height="10" fill="#E00025" />
      <g fill="#fff">
        <rect x="9" y="12.2" width="12" height="1.2" />
        <rect x="14" y="7.6" width="2" height="4.6" /><path d="M14 7.6 15 5.8 16 7.6Z" />
        <rect x="11" y="9" width="1.6" height="3.2" /><path d="M11 9 11.8 7.6 12.6 9Z" />
        <rect x="17.4" y="9" width="1.6" height="3.2" /><path d="M17.4 9 18.2 7.6 19 9Z" />
      </g>
    </svg>
  ) : (
    <svg viewBox="0 0 60 30" className={cls} aria-hidden="true">
      <rect width="60" height="30" fill="#012169" />
      <path d="M0 0 60 30M60 0 0 30" stroke="#fff" strokeWidth="6" />
      <path d="M0 0 60 30M60 0 0 30" stroke="#C8102E" strokeWidth="2" />
      <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10" />
      <path d="M30 0v30M0 15h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  )
}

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

const HOME_TITLE = 'PrakRate: exchange rates in Phnom Penh' // same as index.html

export default function Layout() {
  const { t, toggle, lang } = useI18n()
  const { pathname } = useLocation()
  const { data } = useRates()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  // Each page names itself in the browser tab, history and screen reader, using strings that exist in both languages.
  useEffect(() => {
    let page = ''
    if (pathname === '/compare') page = t('banks')
    else if (pathname === '/changers') page = t('changers')
    else if (pathname === '/data') page = t('dataTitle')
    else if (pathname.startsWith('/provider/')) {
      try { page = data?.providers.find(p => p.id === decodeURIComponent(pathname.slice('/provider/'.length)))?.name ?? '' } catch { /* malformed id: no name */ }
    }
    document.title = page ? `${page} · PrakRate` : HOME_TITLE
  }, [pathname, lang, data, t])
  const nav = ({ isActive }: { isActive: boolean }) =>
    `btn whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium sm:px-3 ${isActive ? 'bg-white/12 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="relative overflow-hidden bg-deep text-white">
        <Guilloche />
        <div className="relative mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-1 gap-y-1 px-4 py-2 sm:gap-x-2">
          <Link to="/" className="mr-auto flex items-center gap-2.5 rounded-lg">
            <Mark className="size-8 sm:size-9" />
            <span className="wide text-base font-extrabold tracking-tight sm:text-lg">PrakRate</span>
          </Link>
          <nav className="flex items-center gap-1">
            <span className="hidden sm:contents"><NavLink to="/compare" className={nav}>{t('banks')}</NavLink></span>
            <NavLink to="/changers" className={nav}>{t('changers')}</NavLink>
            <button onClick={toggle} title={t('languageName')} lang={lang === 'en' ? 'km' : 'en'}
              className="btn inline-flex min-w-11 items-center gap-1.5 rounded-lg border border-white/25 px-2 py-1.5 text-sm font-medium sm:ml-1 sm:gap-2 sm:px-3 hover:border-white/50 hover:bg-white/10">
              <Flag code={lang === 'en' ? 'km' : 'en'} /><span className="sr-only min-[420px]:not-sr-only">{t('language')}</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1"><Outlet /></main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-ink-2 md:grid-cols-[1fr_auto]">
          <p className="max-w-[68ch]">{t('disclaimer')}</p>
          <div className="space-y-1 md:text-right">
            <Link to="/data" className="inline-block py-1.5 font-medium text-royal hover:underline">{t('aboutData')}</Link>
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
