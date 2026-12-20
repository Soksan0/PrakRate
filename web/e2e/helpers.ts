import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page, Route } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
/** Saturday morning in Phnom Penh: the Friday and Saturday rates in the fixtures are all still current. */
export const FIXED_NOW = new Date('2026-12-19T10:00:00+07:00')

export type DataMode = 'ok' | 'empty' | 'error500' | 'abort' | 'malformed' | 'slow'
export interface SetupOptions {
  lang?: 'en' | 'km'
  /** how the data files behave; default 'ok' */
  data?: DataMode
  /** limit the data fault to these files (for example ['rates.json']); default all */
  only?: string[]
  /** milliseconds for 'slow' */
  delayMs?: number
  /** the page's clock; default FIXED_NOW */
  now?: Date
}

export interface Problems { console: string[]; pageErrors: string[]; failedRequests: string[] }

const EMPTY: Record<string, string> = { 'rates.json': '[]', 'changers.json': '{"source":"fixture","changers":[]}' }
// providers.json and changers.json are the hand-kept files the real build copies, so the tests read those directly.
const HAND_KEPT = ['providers.json', 'changers.json']
const fixture = (name: string) =>
  readFileSync(HAND_KEPT.includes(name) ? path.join(here, '..', '..', 'pipeline', 'static', name) : path.join(here, 'fixtures', 'data', name), 'utf8')

async function dataRoute(route: Route, o: SetupOptions) {
  const name = new URL(route.request().url()).pathname.split('/').pop() ?? ''
  const mode = o.data ?? 'ok'
  const hit = !o.only || o.only.includes(name)
  const json = { status: 200, contentType: 'application/json' }
  if (!hit || mode === 'ok') return route.fulfill({ ...json, body: fixture(name) })
  if (mode === 'empty') return route.fulfill({ ...json, body: EMPTY[name] ?? fixture(name) })
  if (mode === 'error500') return route.fulfill({ status: 500, contentType: 'text/plain', body: 'Server error' })
  if (mode === 'abort') return route.abort('failed')
  if (mode === 'malformed') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>oops</title>' })
  await new Promise(r => setTimeout(r, o.delayMs ?? 3000)) // slow
  return route.fulfill({ ...json, body: fixture(name) })
}

/**
 * Call before page.goto. Freezes the clock, serves frozen data, stubs every outside service
 * (fonts, maps, Places) so tests never touch the network, and records anything that goes wrong.
 */
export async function setup(page: Page, o: SetupOptions = {}): Promise<Problems> {
  const problems: Problems = { console: [], pageErrors: [], failedRequests: [] }
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.console.push(`${m.type()}: ${m.text()}`) })
  page.on('pageerror', e => problems.pageErrors.push(String(e)))
  page.on('requestfailed', r => {
    // data faults we injected on purpose are not "problems"
    if (o.data && o.data !== 'ok' && /\/data\/.*\.json/.test(r.url())) return
    problems.failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`)
  })
  page.on('response', r => {
    if (r.status() >= 400 && !(o.data && o.data !== 'ok' && /\/data\/.*\.json/.test(r.url()))) problems.failedRequests.push(`${r.status()} ${r.url()}`)
  })

  await page.clock.setFixedTime(o.now ?? FIXED_NOW)
  await page.route(/fonts\.googleapis\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  await page.route(/fonts\.gstatic\.com/, r => r.fulfill({ status: 200, contentType: 'font/woff2', body: '' }))
  await page.route(/(maps\.google\.com|www\.google\.com\/maps|places\.googleapis\.com|openstreetmap\.org)/,
    r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>map stub</title><p>map stub</p>' }))
  await page.route('**/data/*.json', r => dataRoute(r, o))
  if (o.lang) await page.addInitScript(l => localStorage.setItem('lang', l), o.lang)
  return problems
}

/** Every route a visitor can open, with a text that proves the page rendered. */
export const ROUTES: { name: string; hash: string; ready: RegExp }[] = [
  { name: 'home', hash: '/#/', ready: /Find the best exchange rate/ },
  { name: 'results', hash: '/#/compare?have=USD&want=KHR&amount=100', ready: /banks compared/ },
  { name: 'provider', hash: '/#/provider/acleda?have=USD&want=KHR&amount=100', ready: /Rate over time/ },
  { name: 'changers', hash: '/#/changers', ready: /shops/ },
  { name: 'data', hash: '/#/data', ready: /Where the rates come from/ },
]

export const fixtureJson = <T>(name: string): T => JSON.parse(fixture(name))
