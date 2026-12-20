import { expect, test, type Page } from '@playwright/test'
import { ROUTES, setup } from './helpers'

const BAD = /\b(undefined|NaN|Infinity)\b|\[object|e\+\d/
const noXss = (page: Page) => page.evaluate(() => (window as unknown as { __xss?: number }).__xss)
const body = (page: Page) => page.evaluate(() => document.body.innerText)

// ---------- hostile input ----------
test.describe('hostile URLs', () => {
  const VALUES = ['<img src=x onerror=window.__xss=1>', "'; DROP TABLE rates;--", '%00', 'NaN', 'Infinity', '-5', '0', '1e309', '9'.repeat(400), '١٢٣', '%20', 'USD%0d%0aX-Evil:1', 'constructor', '__proto__']
  for (const v of VALUES) {
    test(`/compare with "${v.slice(0, 24)}" as amount, have and want`, async ({ page }) => {
      const problems = await setup(page)
      await page.goto(`/#/compare?have=${v}&want=${v}&amount=${v}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(problems.pageErrors).toEqual([])
      expect(await noXss(page)).toBeUndefined()
      expect(await body(page)).not.toMatch(BAD)
      await page.goto(`/#/compare?have=USD&want=KHR&amount=${v}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await body(page)).not.toMatch(BAD)
      expect(problems.pageErrors).toEqual([])
    })
  }
  for (const id of ['<img src=x onerror=window.__xss=1>', '../../etc/passwd', '%E0%A4%A', 'constructor', '__proto__', 'toString', 'acleda%00']) {
    test(`/provider/${id.slice(0, 24)} is a clean not-found (or home when the path is not a bank route)`, async ({ page }) => {
      const problems = await setup(page)
      await page.goto(`/#/provider/${id}`)
      await expect(page.getByText(/That bank isn’t on PrakRate\.|Find the best exchange rate/)).toBeVisible()
      expect(problems.pageErrors).toEqual([])
      expect(await noXss(page)).toBeUndefined()
    })
  }
  for (const hash of ['/#//', '/#/compare/', '/#/compare?amount=', '/#/changers?area=<x>', '/#/data/extra', '/#', '/#/?have=USD', '/#/provider/']) {
    test(`odd route ${hash} still shows a page`, async ({ page }) => {
      const problems = await setup(page)
      await page.goto(hash)
      await expect(page.locator('main')).toContainText(/\S{4,}/)
      expect(problems.pageErrors).toEqual([])
    })
  }
})

test.describe('hostile typing', () => {
  const SEARCHES = ['<b>x</b>', '<img src=x onerror=window.__xss=1>', '([', '\\', '%', '😀', 'ហាង', 'a'.repeat(5000), '   ', '^$.*+?|{}']
  for (const q of SEARCHES) {
    test(`exchanger search "${q.slice(0, 20)}"`, async ({ page }) => {
      const problems = await setup(page)
      await page.goto('/#/changers')
      await page.getByRole('searchbox').fill(q)
      await expect(page.getByText(/shops?/).first()).toBeVisible()
      expect(problems.pageErrors).toEqual([])
      expect(await noXss(page)).toBeUndefined()
      expect(await body(page)).not.toMatch(BAD)
    })
  }
  for (const v of ['1e5', '٣٠٠', '<img src=x onerror=window.__xss=1>', '-5', '0.0000001', '1.2.3', '1'.repeat(5000), '..', ',,,', '   ']) {
    test(`amount box takes "${v.slice(0, 20)}" without breaking`, async ({ page }) => {
      const problems = await setup(page)
      await page.goto('/#/')
      await page.locator('#amount').fill(v)
      await page.getByRole('button', { name: 'Compare rates' }).click({ force: true, timeout: 2000 }).catch(() => {})
      expect(problems.pageErrors).toEqual([])
      expect(await noXss(page)).toBeUndefined()
      expect(await body(page)).not.toMatch(BAD)
      const shown = await page.locator('#amount').inputValue()
      expect(shown).toMatch(/^[\d,.]*$/)
    })
  }
  test('a tiny amount never shows NaN or a blank payout', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=0.0000001')
    await expect(page.getByText(/banks compared|No bank has a current rate/)).toBeVisible()
    expect(await body(page)).not.toMatch(BAD)
  })
  test('rapid swapping and chip clicking leaves a consistent page', async ({ page }) => {
    const problems = await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    for (let i = 0; i < 21; i++) await page.getByRole('button', { name: 'Swap currencies' }).click()
    await expect(page).toHaveURL(/have=KHR&want=USD/)
    await page.goto('/#/changers')
    const chips = page.locator('[role=group] button')
    const n = await chips.count()
    for (let i = 0; i < 40; i++) await chips.nth(i % n).click()
    expect(problems.pageErrors).toEqual([])
  })
})

test.describe('hostile browser state', () => {
  test('storage that throws on every use does not break the app', async ({ page }) => {
    const problems = await setup(page)
    await page.addInitScript(() => {
      const boom = () => { throw new DOMException('denied', 'SecurityError') }
      Storage.prototype.getItem = boom; Storage.prototype.setItem = boom; Storage.prototype.removeItem = boom
    })
    for (const r of ROUTES) {
      await page.goto(r.hash)
      await expect(page.locator('main')).toContainText(/\S{4,}/)
    }
    await page.getByRole('button', { name: /ខ្មែរ/ }).click()
    expect(problems.pageErrors).toEqual([])
  })
  test('a damaged or old saved district filter is ignored', async ({ page }) => {
    await setup(page)
    for (const v of ['Area not known', '<x>', '', 'BKK']) {
      await page.addInitScript(x => sessionStorage.setItem('area', x), v)
    }
    await page.goto('/#/changers')
    await expect(page.locator('article').first()).toBeVisible()
  })
  test('without JavaScript the page says so instead of staying blank', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false })
    const page = await ctx.newPage()
    await page.goto('/#/')
    const visible = (await page.locator('body').innerText()).trim()
    await ctx.close()
    expect(visible.length, 'a visitor with scripts off sees nothing').toBeGreaterThan(20)
  })
})

// ---------- small screens: reflow at 320 px ----------
for (const r of ROUTES) {
  test(`no sideways scroll at 320 px wide: ${r.name}`, async ({ page }) => {
    await setup(page)
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(r.hash)
    await expect(page.locator('main h1, main h2').first()).toBeVisible()
    const w = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }))
    expect(w.s, `${w.s}px content in ${w.c}px window`).toBeLessThanOrEqual(w.c)
  })
}

// ---------- titles and keyboard ----------
test('every page has its own title', async ({ page }) => {
  await setup(page)
  const titles = new Set<string>()
  for (const r of ROUTES) {
    await page.goto(r.hash)
    await expect(page.locator('main h1, main h2').first()).toBeVisible()
    titles.add(await page.title())
  }
  expect(titles.size, `titles: ${[...titles].join(' | ')}`).toBe(ROUTES.length)
})

async function tabStops(page: Page, max: number) {
  const stops: { name: string; tag: string; ring: boolean }[] = []
  // iframes (the Google map) draw their own focus inside the frame, so they are not judged here
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab')
    const s = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      if (!el || el === document.body) return null
      if (el.tagName === 'IFRAME') return { name: 'iframe', tag: 'iframe', ring: true }
      const cs = getComputedStyle(el)
      const field = el.closest('.field')
      const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
        (!!field && getComputedStyle(field).boxShadow !== 'none')
      const label = el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText?.trim() || (el as HTMLInputElement).placeholder || el.closest('label')?.innerText?.trim() || ''
      return { name: label.replace(/\s+/g, ' ').slice(0, 60), tag: el.tagName.toLowerCase(), ring }
    })
    if (!s) break
    stops.push(s)
  }
  return stops
}
for (const r of ROUTES) {
  test(`keyboard: every tab stop on ${r.name} has a name and a visible focus ring`, async ({ page }) => {
    await setup(page)
    await page.goto(r.hash)
    await expect(page.locator('main h1, main h2').first()).toBeVisible()
    const stops = await tabStops(page, 70)
    expect(stops.length).toBeGreaterThan(5)
    expect(stops.filter(s => !s.name).map(s => s.tag), 'stops with no accessible name').toEqual([])
    expect(stops.filter(s => !s.ring).map(s => `${s.tag}: ${s.name}`), 'stops with no visible focus').toEqual([])
  })
}
test('keyboard: the home form can be completed without a mouse', async ({ page }) => {
  await setup(page)
  await page.goto('/#/')
  await page.locator('#amount').fill('')
  await page.keyboard.type('250')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/amount=250$/)
})
test('keyboard: chips, dropdown and language button work with Enter and Space', async ({ page }) => {
  await setup(page)
  await page.goto('/#/changers')
  const chip = page.locator('[role=group] button').nth(1)
  await chip.focus()
  await page.keyboard.press('Space')
  await expect(chip).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/#/')
  const toggle = page.getByRole('button', { name: /See other banks/ }).first()
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Collapse' })).toBeVisible()
  const lang = page.getByRole('button', { name: /ខ្មែរ/ })
  await lang.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'km')
})
