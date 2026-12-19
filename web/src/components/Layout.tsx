import { Link, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useI18n } from '../lib/i18n'
import { Alert } from './Icons'

export default function Layout() {
  const { t, toggle } = useI18n()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-brand-900 text-white">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-lg tracking-tight">
            <img src="./favicon.svg" alt="" className="size-7" />
            <span>Prak<span className="text-accent">Rate</span></span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link to="/admin" className="hidden sm:inline-block rounded-lg px-3 py-1.5 text-white/80 hover:text-white hover:bg-white/10">{t('admin')}</Link>
            <button onClick={toggle} className="rounded-lg border border-white/25 px-3 py-1.5 font-medium hover:bg-white/10">{t('language')}</button>
          </nav>
        </div>
      </header>
      <div role="note" className="bg-amber-50 border-b border-amber-200 text-amber-900 text-sm">
        <div className="mx-auto max-w-6xl px-4 py-2 flex items-start gap-2">
          <Alert className="size-4 mt-0.5 shrink-0" />
          <p><strong className="font-semibold">{t('demoBanner')}</strong> {t('demoBannerMore')}</p>
        </div>
      </div>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-slate-500 space-y-3">
          <p className="max-w-3xl">{t('disclaimer')}</p>
          <p className="flex gap-4"><span>© PrakRate prototype</span><Link className="sm:hidden underline" to="/admin">{t('admin')}</Link></p>
        </div>
      </footer>
    </div>
  )
}
