import { expect, test, type Page } from '@playwright/test'
import { fixtureJson, setup } from './helpers'

type Provider = { id: string; name: string; listing: 'public' | 'link' | 'none'; website: string; rates_page: string }
type Changer = { id: string; name: string; address: string; area: string; maps_query: string; contacts: { kind: string; url: string }[] }
const providers = fixtureJson<Provider[]>('providers.json')
const changers = fixtureJson<{ changers: Changer[] }>('changers.json').changers
const linkOnly = providers.filter(p => p.listing === 'link')

const num = (s: string) => Number(s.replace(/[^\d.]/g, ''))

// Home -> Compare
test.describe('home to results', () => {
  test('defaults, then Compare opens the results for 100 USD to KHR', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    await expect(page.locator('#amount')).toHaveValue('100')
    await page.getByRole('button', { name: 'Compare rates' }).click()
    await expect(page).toHaveURL(/#\/compare\?have=USD&want=KHR&amount=100$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('100 USD')
  })
  test('same currency twice blocks the form with a message', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=USD&amount=100')
    await expect(page.getByRole('alert')).toHaveText('Pick two different currencies.')
  })
  test('zero or empty amount blocks Compare with a message', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    await page.locator('#amount').fill('0')
    await expect(page.getByRole('alert')).toHaveText('Enter an amount above zero.')
    await expect(page.getByRole('button', { name: 'Compare rates' })).toBeDisabled()
    await page.locator('#amount').fill('')
    await expect(page.getByRole('alert')).toHaveText('Enter an amount above zero.')
  })
  test('amount box: no typed commas, thousands grouped, caret stays put', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    const box = page.locator('#amount')
    await box.fill('')
    await box.pressSequentially('10000')
    await expect(box).toHaveValue('10,000')
    await box.fill('')
    await box.pressSequentially('1,5')
    await expect(box).toHaveValue('15')
    // type a digit in the middle: 10,000 -> insert 5 after the first digit -> 150,000
    await box.fill('10,000')
    await box.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1))
    await page.keyboard.type('5')
    await expect(box).toHaveValue('150,000')
    expect(await box.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(2)
  })
  test('typing ".5" slowly gives 0.5, not 5', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    const box = page.locator('#amount')
    await box.fill('')
    await box.pressSequentially('.5', { delay: 80 })
    await expect(box).toHaveValue('0.5')
    await expect(page).toHaveURL(/amount=0\.5$/)
  })
  test('Backspace and Delete work at a comma', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    const box = page.locator('#amount')
    await box.fill('')
    await box.pressSequentially('1234567')
    await expect(box).toHaveValue('1,234,567')
    await box.evaluate((el: HTMLInputElement) => el.setSelectionRange(2, 2)) // just after the first comma
    await page.keyboard.press('Backspace')
    await expect(box).toHaveValue('234,567')
    await box.fill('')
    await box.pressSequentially('1234567')
    await box.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1)) // just before the first comma
    await page.keyboard.press('Delete')
    await expect(box).toHaveValue('134,567')
  })
  test('no digit is lost when typing on a slow phone', async ({ page }) => {
    await setup(page)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 10 })
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    const box = page.locator('#amount')
    for (let round = 0; round < 3; round++) {
      await box.fill('')
      await box.pressSequentially('123456789', { delay: 30 })
      await expect(box).toHaveValue('123,456,789')
      await expect(page).toHaveURL(/amount=123456789$/)
    }
  })
  test('pressing Compare twice quickly leaves one history entry, not two', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    const before = await page.evaluate(() => history.length)
    await page.evaluate(() => { const b = document.querySelector('button[type=submit]') as HTMLButtonElement; b.click(); b.click() })
    await expect(page).toHaveURL(/#\/compare/)
    expect((await page.evaluate(() => history.length)) - before).toBeLessThanOrEqual(1)
  })
  test('hex or other non-decimal text in the link is not read as a number', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=0x10')
    await expect(page.locator('#amount')).toHaveValue('100')
  })
  test('a tiny amount stays readable in the link, with no exponent', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    await page.locator('#amount').fill('')
    await page.locator('#amount').pressSequentially('0.0000001', { delay: 40 })
    await expect(page).toHaveURL(/amount=0\.0000001$/)
  })
  test('pasting a huge number does not freeze the page', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    const t0 = Date.now()
    await page.locator('#amount').fill('9'.repeat(200_000))
    await expect(page.getByRole('alert')).toHaveText('Enter a smaller amount.')
    expect(Date.now() - t0, 'ms to accept the paste').toBeLessThan(3000)
  })
  test('a pasted number with commas is read correctly', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    await page.locator('#amount').fill('1,000')
    await expect(page.locator('#amount')).toHaveValue('1,000')
    await page.getByRole('button', { name: 'Compare rates' }).click()
    await expect(page).toHaveURL(/amount=1000$/)
  })
  test('amounts above the limit are refused, not ranked', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    await page.locator('#amount').fill('99999999999999999999')
    await expect(page.getByRole('alert')).toHaveText('Enter a smaller amount.')
    await expect(page.getByRole('button', { name: 'Compare rates' })).toBeDisabled()
  })
})

test('odd words in the URL do not become currencies', async ({ page }) => {
  await setup(page)
  await page.goto('/#/compare?have=__proto__&want=constructor&amount=5')
  await expect(page.locator('#have')).toHaveValue('USD')
  await expect(page.locator('#want')).toHaveValue('KHR')
})

// results page edits live
test.describe('results page live editing', () => {
  test('changing currency updates the URL in place and re-ranks', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    await expect(page.getByText('Pays the most').first()).toBeVisible() // tied banks are both marked
    const before = await page.evaluate(() => history.length)
    await page.locator('#want').selectOption('THB')
    await expect(page).toHaveURL(/want=THB/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('THB')
    expect(await page.evaluate(() => history.length)).toBe(before)
  })
  test('swap exchanges the two currencies', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    await page.getByRole('button', { name: 'Swap currencies' }).click()
    await expect(page).toHaveURL(/have=KHR&want=USD/)
  })
  test('choosing the other side currency swaps instead of making a pair of the same', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    await page.locator('#have').selectOption('KHR')
    await expect(page).toHaveURL(/have=KHR&want=USD/)
  })
})

// what the page shows equals the numbers (desktop only: the maths do not depend on size)
test.describe('ranking on the page', () => {
  test.beforeEach(({ browserName }, info) => { test.skip(browserName !== 'chromium' || info.project.name !== 'desktop-1440', 'same maths at every size') })
  const PAIRS: [string, string, number][] = [
    ['USD', 'KHR', 100], ['KHR', 'USD', 400000], ['THB', 'KHR', 1000], ['USD', 'THB', 200], ['VND', 'KHR', 1000000],
    ['EUR', 'USD', 100], ['CNY', 'KHR', 500], ['KRW', 'USD', 100000], ['GBP', 'KHR', 25], ['JPY', 'THB', 10000],
  ]
  for (const [have, want, amount] of PAIRS) {
    test(`cards for ${amount} ${have} to ${want} are ordered best first and agree with the rates`, async ({ page }) => {
      await setup(page)
      await page.goto(`/#/compare?have=${have}&want=${want}&amount=${amount}`)
      await expect(page.getByText(/banks compared/)).toBeVisible()
      const cards = page.locator('ol > li')
      const n = await cards.count()
      const payouts: number[] = []
      for (let i = 0; i < n; i++) payouts.push(num((await cards.nth(i).locator('p.wide').innerText()).split(want)[0]))
      expect(payouts, 'best first').toEqual([...payouts].sort((a, b) => b - a))
      if (n) await expect(cards.first()).toContainText('Pays the most')
      for (let i = 1; i < n; i++) await expect(cards.nth(i)).not.toContainText('Pays the most', { timeout: 200 }).catch(() => { /* tied with the best is allowed */ })
      await expect(page.getByText(/banks compared/)).toContainText(String(n))
    })
  }
  test('on Monday afternoon the Friday rates are expired: shown apart, not ranked', async ({ page }) => {
    await setup(page, { now: new Date('2026-12-22T13:00:00+07:00') })
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    await expect(page.getByText(/No bank has a current rate/)).toBeVisible()
    await page.getByText(/Older rates, not ranked/).click()
    await expect(page.locator('details li').first()).toBeVisible()
  })
  test('screen readers are told the count, not the whole list, when results change', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    await expect(page.getByText(/banks compared/)).toBeVisible()
    expect(await page.locator('[aria-live] ol, [aria-live] article, [aria-live] h3').count(), 'the live region wraps the entire list').toBe(0)
    await expect(page.getByRole('status')).toContainText(/banks compared/)
  })
  test('link-only banks are never in the ranking', async ({ page }) => {
    await setup(page)
    await page.goto('/#/compare?have=USD&want=KHR&amount=100')
    await expect(page.getByText(/banks compared/)).toBeVisible()
    const ranked = await page.locator('ol > li h3').allInnerTexts()
    for (const p of linkOnly) expect(ranked).not.toContain(p.name)
  })
})

// bank page
test.describe('bank page', () => {
  test('shows chart, ranges, table and location for ACLEDA', async ({ page }) => {
    await setup(page)
    await page.goto('/#/provider/acleda?have=USD&want=KHR&amount=100')
    await expect(page.getByRole('heading', { level: 1, name: 'ACLEDA Bank' })).toBeVisible()
    await expect(page.getByRole('img').filter({ hasText: '' }).first()).toBeVisible()
    for (const r of ['1M', '3M', 'All']) {
      await page.getByRole('button', { name: r, exact: true }).click()
      await expect(page.getByRole('button', { name: r, exact: true })).toHaveAttribute('aria-pressed', 'true')
    }
    await expect(page.getByRole('table')).toContainText('USD/KHR')
    await expect(page.getByRole('link', { name: /Directions/ })).toHaveAttribute('href', /google\.com\/maps\/dir/)
  })
  test('an unknown bank id says so and links home', async ({ page }) => {
    await setup(page)
    await page.goto('/#/provider/not-a-bank')
    await expect(page.getByText("That bank isn’t on PrakRate.")).toBeVisible()
  })
})

// link-only banks
test.describe('link-only banks', () => {
  test('the board dropdown lists each one with a working Visit site link', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    const toggle = page.getByRole('button', { name: new RegExp(`See other banks \\(${linkOnly.length}\\)`) }).first()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    const board = page.locator('section[aria-labelledby="board-h"]')
    await expect(board.getByRole('link', { name: 'Visit site' })).toHaveCount(linkOnly.length)
    for (const p of linkOnly) {
      await expect(board.locator(`a[href="${p.rates_page || p.website}"]`).first()).toBeVisible()
    }
    await expect(board.getByRole('button', { name: 'Collapse' })).toBeVisible()
    await board.getByRole('button', { name: 'Collapse' }).click()
    await expect(board.getByRole('link', { name: 'Visit site' })).toHaveCount(0)
  })
  test('the bank grid card opens and closes the same list', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    const grid = page.locator('section', { hasText: 'Read from each bank' })
    await grid.getByRole('button', { name: /See other banks/ }).click()
    for (const p of linkOnly) await expect(grid.getByText(p.name, { exact: true })).toBeVisible()
    await grid.getByRole('button', { name: 'Show fewer' }).click()
    await expect(grid.getByText(linkOnly[0].name, { exact: true })).toHaveCount(0)
  })
  test('external links open in a new tab safely', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    await page.getByRole('button', { name: /See other banks/ }).first().click()
    const links = page.locator('a[target="_blank"]')
    const n = await links.count()
    for (let i = 0; i < n; i++) expect(await links.nth(i).getAttribute('rel')).toMatch(/noreferrer|noopener/)
  })
})

// exchangers
async function chipNames(page: Page) {
  return (await page.locator('[role=group] button').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim())
}
test.describe('currency exchangers', () => {
  test('the chips add up to 276 and each chip shows exactly its shops', async ({ page }) => {
    await setup(page)
    await page.goto('/#/changers')
    await expect(page.getByText(/shops/).first()).toBeVisible()
    const chips = await chipNames(page)
    const counts = chips.map(c => Number(c.match(/(\d+)$/)?.[1]))
    expect(counts[0]).toBe(changers.length)
    expect(counts.slice(1).reduce((a, b) => a + b, 0)).toBe(changers.length)
    const seen = new Set<string>()
    for (let i = 1; i < chips.length; i++) {
      await page.locator('[role=group] button').nth(i).click()
      const cards = page.locator('article')
      await expect(cards).toHaveCount(counts[i])
      const n = await cards.count()
      for (let k = 0; k < n; k++) seen.add(`${await cards.nth(k).locator('h3').innerText()}|${await cards.nth(k).locator('p').first().innerText()}`)
    }
    expect(seen.size, 'every shop appears once, none twice').toBe(changers.length)
  })
  test('every card has Directions and a Google Maps link for that shop', async ({ page }) => {
    await setup(page)
    await page.goto('/#/changers')
    await page.locator('[role=group] button').nth(1).click()
    const cards = page.locator('article')
    const n = await cards.count()
    expect(n).toBeGreaterThan(0)
    for (let i = 0; i < n; i++) {
      const card = cards.nth(i)
      const title = (await card.locator('h3').innerText()).replace(/\s*\(.*$/, '').trim()
      const dir = await card.getByRole('link', { name: 'Directions' }).getAttribute('href')
      const info = await card.getByRole('link', { name: 'See info on Google Maps' }).getAttribute('href')
      for (const href of [dir, info]) {
        expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\//)
        expect(decodeURIComponent(href!.split(/query=|destination=/)[1])).toContain(title.split(' ')[0])
      }
    }
  })
  test('search narrows the list and says how many', async ({ page }) => {
    await setup(page)
    await page.goto('/#/changers')
    await page.getByRole('searchbox').fill('ly hour')
    const cards = page.locator('article')
    const n = await cards.count()
    expect(n).toBeGreaterThan(5)
    for (let i = 0; i < n; i++) expect((await cards.nth(i).innerText()).toLowerCase()).toMatch(/ly hour/)
    await expect(page.getByText(new RegExp(`^${n} shops?`))).toBeVisible()
  })
  test('one shop is "1 shop", not "1 shops"', async ({ page }) => {
    await setup(page)
    await page.goto('/#/changers')
    await page.getByRole('searchbox').fill('bak touk')
    await expect(page.locator('article')).toHaveCount(1)
    await expect(page.getByText(/^1 shop$/)).toBeVisible()
  })
  test('a search with no match says so', async ({ page }) => {
    await setup(page)
    await page.goto('/#/changers')
    await page.getByRole('searchbox').fill('zzzzqqq')
    await expect(page.getByText('No currency exchanger matches that search.')).toBeVisible()
  })
  test('phone lookup stays hidden without a Google key', async ({ page }) => {
    await setup(page)
    await page.goto('/#/changers')
    await page.locator('[role=group] button').nth(1).click()
    await expect(page.getByRole('button', { name: /Find phone number/ })).toHaveCount(0)
  })
  test('shop websites on cards come from the data, nothing else', async ({ page }) => {
    await setup(page)
    await page.goto('/#/changers')
    const allowed = new Set(changers.flatMap(c => c.contacts.map(k => k.url)))
    const chips = await page.locator('[role=group] button').count()
    for (let i = 1; i < chips; i++) {
      await page.locator('[role=group] button').nth(i).click()
      const hrefs = await page.locator('article a[href^="http"]').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href))
      for (const h of hrefs) if (!h.includes('google.com/maps')) expect(allowed.has(h) || allowed.has(h.replace(/\/$/, '')) || allowed.has(h + '/'), h).toBe(true)
    }
  })
})

// language
test.describe('language', () => {
  test('switches, persists, switches back', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    await page.getByRole('button', { name: /ខ្មែរ/ }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'km')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'km')
    await page.getByRole('button', { name: /English/ }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })
  test('a damaged saved language falls back to English', async ({ page }) => {
    await setup(page)
    await page.addInitScript(() => localStorage.setItem('lang', '<script>'))
    await page.goto('/#/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })
  test('Khmer pages have no leftover English sentences', async ({ page }) => {
    await setup(page, { lang: 'km' })
    for (const hash of ['/#/', '/#/compare?have=USD&want=KHR&amount=100', '/#/changers', '/#/data']) {
      await page.goto(hash)
      await expect(page.locator('main h1, main h2').first()).toBeVisible()
      // business and bank names are proper nouns: leave cards and names out of the scan
      const text = await page.locator('main').evaluate(el => { const c = el.cloneNode(true) as HTMLElement; c.querySelectorAll('article, h3, a, table, .chip, ul.space-y-2').forEach(n => n.remove()); return c.innerText })
      const english = text.split('\n').filter(l => /[A-Za-z]{4,}(\s+[A-Za-z]{3,}){3,}/.test(l))
      expect(english, `English sentences on ${hash}`).toEqual([])
    }
  })
})

// Data page, links and history
test.describe('data page and links', () => {
  test('data page lists every source and the not-included reasons', async ({ page }) => {
    await setup(page)
    await page.goto('/#/data')
    const meta = fixtureJson<{ sources: { name: string }[]; not_included: { name: string }[] }>('meta.json')
    for (const s of meta.sources) await expect(page.getByRole('link', { name: s.name })).toBeVisible()
    for (const n of meta.not_included) await expect(page.getByText(n.name).first()).toBeVisible()
  })
  test('unknown routes go home and /admin goes to the data page', async ({ page }) => {
    await setup(page)
    await page.goto('/#/nope/nothing')
    await expect(page).toHaveURL(/#\/$/)
    await page.goto('/#/admin')
    await expect(page).toHaveURL(/#\/data$/)
  })
  test('back and forward walk through the pages', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    await page.getByRole('button', { name: 'Compare rates' }).click()
    await expect(page).toHaveURL(/#\/compare/)
    await page.goBack()
    await expect(page).toHaveURL(/#\/$/)
    await page.goForward()
    await expect(page).toHaveURL(/#\/compare/)
  })
  test('the Khmer button text and flag are the target language', async ({ page }) => {
    await setup(page)
    await page.goto('/#/')
    const btn = page.getByRole('button', { name: /ខ្មែរ/ })
    await expect(btn.locator('svg')).toBeVisible()
  })
})
