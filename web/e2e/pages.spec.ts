import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { ROUTES, setup, type DataMode } from './helpers'

const LANGS = ['en', 'km'] as const
const BAD_TEXT = /\b(undefined|NaN|Infinity)\b|\[object|e\+\d/

async function ready(page: Page, r: (typeof ROUTES)[number], lang: 'en' | 'km') {
  if (lang === 'en') await expect(page.getByText(r.ready).first()).toBeVisible()
  else await expect(page.locator('main h1, main h2').first()).toBeVisible()
}
const bodyText = (page: Page) => page.evaluate(() => document.body.innerText)

// 1. Every page renders in both languages without console problems, failed requests or odd text.
for (const lang of LANGS) for (const r of ROUTES) {
  test(`renders cleanly: ${r.name} (${lang})`, async ({ page }) => {
    const problems = await setup(page, { lang })
    await page.goto(r.hash)
    await ready(page, r, lang)
    expect(problems.pageErrors).toEqual([])
    expect(problems.console).toEqual([])
    expect(problems.failedRequests).toEqual([])
    expect(await bodyText(page)).not.toMatch(BAD_TEXT)
    expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang)
  })
}

// 2. No sideways scroll at any of the three sizes.
for (const lang of LANGS) for (const r of ROUTES) {
  test(`no sideways scroll: ${r.name} (${lang})`, async ({ page }) => {
    await setup(page, { lang })
    await page.goto(r.hash)
    await ready(page, r, lang)
    const over = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth }))
    expect(over.scroll, `page is ${over.scroll}px wide in a ${over.width}px window`).toBeLessThanOrEqual(over.width)
  })
}

// 2b. Nothing is cut off: no visible text sits partly outside a box that hides overflow
// (a sideways-scroll check cannot see this, because hidden overflow never scrolls).
async function cutOff(page: Page) {
  return page.evaluate(() => {
    const out: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const n = walker.currentNode as Text
      if (!n.textContent?.trim()) continue
      const el = n.parentElement as HTMLElement
      const range = document.createRange()
      range.selectNodeContents(n)
      const r = range.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const box = el.getBoundingClientRect()
      if (box.width <= 1 && box.height <= 1) continue // visually hidden text for screen readers (sr-only)
      for (let a: HTMLElement | null = el; a && a !== document.documentElement; a = a.parentElement) {
        const cs = getComputedStyle(a)
        if (cs.display === 'none' || cs.visibility === 'hidden') break
        if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') break // can be scrolled to
        if ((cs.overflowX === 'hidden' || cs.overflowX === 'clip') && cs.textOverflow !== 'ellipsis' && a.getBoundingClientRect().width > 4) {
          const ar = a.getBoundingClientRect()
          if (r.right > ar.right + 1 || r.left < ar.left - 1) {
            out.push(`"${n.textContent.trim().slice(0, 28)}" in <${el.tagName.toLowerCase()}> is cut by <${a.tagName.toLowerCase()} class="${String(a.className).slice(0, 36)}"> (text ends at ${Math.round(r.right)}px, box ends at ${Math.round(ar.right)}px)`)
            break
          }
        }
      }
    }
    return out
  })
}
for (const lang of LANGS) for (const r of ROUTES) {
  test(`nothing is cut off: ${r.name} (${lang})`, async ({ page }) => {
    await setup(page, { lang })
    await page.goto(r.hash)
    await ready(page, r, lang)
    expect(await cutOff(page)).toEqual([])
  })
}
test('nothing is cut off with the other-banks lists open', async ({ page }) => {
  await setup(page)
  await page.goto('/#/')
  while (await page.getByRole('button', { name: /See other banks/ }).count()) await page.getByRole('button', { name: /See other banks/ }).first().click()
  expect(await cutOff(page)).toEqual([])
})

// 2b-2. The smallest phone we reflow for (320 px): nothing is cut off either.
for (const lang of LANGS) for (const r of ROUTES) {
  test(`nothing is cut off at 320 px: ${r.name} (${lang})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-375', 'sets its own width')
    await setup(page, { lang })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(r.hash)
    await ready(page, r, lang)
    expect(await cutOff(page)).toEqual([])
  })
}

// 2c. Text is never cut short with "..." on Home or Results: bank names, addresses and "best at" lines stay readable.
for (const r of ROUTES.filter(x => x.name === 'home' || x.name === 'results')) {
  test(`no text is shortened with an ellipsis: ${r.name}`, async ({ page }) => {
    await setup(page)
    await page.goto(r.hash)
    await expect(page.getByText(r.ready).first()).toBeVisible()
    for (let i = 0; i < 3 && (await page.getByRole('button', { name: /See other banks/ }).count()); i++) await page.getByRole('button', { name: /See other banks/ }).first().click()
    const cut = await page.evaluate(() => [...document.querySelectorAll('body *')]
      .filter(e => getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent?.slice(0, 50)))
    expect(cut, 'text cut off with an ellipsis').toEqual([])
  })
}

// 2d. Phones: buttons are at least 44x44 px (WCAG 2.5.5) and standalone links at least 24 px tall (WCAG 2.2 AA 2.5.8).
test('phone: buttons are 44px and links are 24px or more', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-375', 'phone sizes only')
  const offenders: string[] = []
  for (const r of ROUTES) {
    await setup(page)
    await page.goto(r.hash)
    await page.waitForTimeout(300)
    const found = await page.evaluate(() => {
      const out: string[] = []
      document.querySelectorAll('a[href], button, [role=button]').forEach(el => {
        const b = el as HTMLElement
        const rect = b.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) return
        const cs = getComputedStyle(b)
        if (b.tagName === 'A' && cs.display === 'inline' && b.closest('p')) return // links inside a sentence are exempt
        if (/\bsize-\d/.test(b.className)) return // round icon buttons that sit inside a larger tappable card
        const label = `${b.tagName.toLowerCase()} "${(b.getAttribute('aria-label') || b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`
        const buttonLike = b.tagName === 'BUTTON' || b.classList.contains('btn')
        if (buttonLike && (rect.height < 43.5 || rect.width < 43.5)) out.push(label)
        else if (!buttonLike && rect.height < 24) out.push(label)
      })
      return out
    })
    for (const f of found) offenders.push(`${r.name}: ${f}`)
  }
  expect(offenders).toEqual([])
})

// 3. Data trouble: never a blank page, never a crash; a failed load shows the message and a Reload button.
const STATES: { mode: DataMode; files: string[]; routes: string[]; alert: boolean }[] = [
  { mode: 'error500', files: ['rates.json'], routes: ['home', 'results', 'provider', 'data'], alert: true },
  { mode: 'abort', files: ['rates.json'], routes: ['home', 'results', 'provider', 'data'], alert: true },
  { mode: 'malformed', files: ['rates.json'], routes: ['home', 'results', 'provider', 'data'], alert: true },
  { mode: 'error500', files: ['changers.json'], routes: ['changers'], alert: true },
  { mode: 'abort', files: ['changers.json'], routes: ['changers'], alert: true },
  { mode: 'malformed', files: ['changers.json'], routes: ['changers'], alert: true },
  { mode: 'empty', files: ['rates.json'], routes: ['home', 'results', 'provider', 'data'], alert: false },
  { mode: 'empty', files: ['changers.json'], routes: ['changers'], alert: false },
]
for (const s of STATES) for (const name of s.routes) {
  test(`data ${s.mode} (${s.files[0]}): ${name} stays usable`, async ({ page }) => {
    const r = ROUTES.find(x => x.name === name)!
    const problems = await setup(page, { data: s.mode, only: s.files })
    await page.goto(r.hash)
    if (s.alert) {
      await expect(page.getByRole('alert')).toContainText(/could not be loaded/i)
      await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible()
    } else {
      await expect(page.locator('main')).toContainText(/\S{3,}/)
      await page.waitForTimeout(300)
    }
    expect(problems.pageErrors).toEqual([])
    expect(await bodyText(page)).not.toMatch(BAD_TEXT)
    expect((await bodyText(page)).trim().length).toBeGreaterThan(40)
  })
}

test('slow data: a loading message shows first, then the page', async ({ page }) => {
  const problems = await setup(page, { data: 'slow', only: ['rates.json'], delayMs: 1500 })
  await page.goto('/#/compare?have=USD&want=KHR&amount=100')
  await expect(page.getByRole('status')).toContainText(/Loading/)
  await expect(page.getByText(/banks compared/)).toBeVisible({ timeout: 8000 })
  expect(problems.pageErrors).toEqual([])
})

// 4. Accessibility: no serious or critical axe findings (WCAG 2.1 A and AA), both languages.
for (const lang of LANGS) for (const r of ROUTES) {
  test(`axe: ${r.name} (${lang})`, async ({ page }) => {
    await setup(page, { lang })
    await page.goto(r.hash)
    await ready(page, r, lang)
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    const bad = res.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
    expect(bad.map(v => `${v.id} (${v.impact}): ${v.nodes.length} node(s), e.g. ${v.nodes[0]?.target.join(' ')}`)).toEqual([])
  })
}

test('axe: home with "See other banks" open', async ({ page }) => {
  await setup(page)
  await page.goto('/#/')
  await page.getByRole('button', { name: /See other banks/ }).first().click()
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const bad = res.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
  expect(bad.map(v => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([])
})
