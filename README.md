# PrakRate

Compares what Phnom Penh banks pay for foreign currency, ranked by how much money you actually get.
Pick an amount and two currencies and the banks are listed best first. Each bank has its own page with
rate history, the National Bank of Cambodia's official rate for comparison, and a map. A separate directory
lists 276 currency exchangers with directions. The site is in English and Khmer.

Live site: <https://soksan0.github.io/PrakRate/>

## How it works

There is no server and no database. GitHub Actions reads the banks' public rate pages on a schedule,
writes the result as JSON files, and publishes them with the website to GitHub Pages. The browser does
the rest.

```
every 6 hours, and on every push to main (GitHub Actions)

  bank rate pages ─┐
  Frankfurter API ─┼─►  pipeline/ (Python)  ─►  JSON files  ─►  web/ (React build)  ─►  GitHub Pages
  last published   ─┘                                                                        │
  data (for history)                                                                         ▼
                                                                      the browser loads the JSON and does
                                                                      the ranking, charts and maps itself
```

- **`pipeline/`** has one parser per bank. Each parser raises an error when a page no longer looks as
  expected, so a bank redesigning its site shows up as a failed source rather than wrong numbers.
- **History** is kept without a database. Each run first downloads the data the site is currently serving,
  appends the new rates, and publishes the longer file.
- **`web/`** is a React and TypeScript app (Vite, Tailwind) that is built into plain static files. It uses
  hash routes (`#/compare`), so it works on GitHub Pages under any repository name.

What the build does when something goes wrong:

- A bank's page changed or did not answer: that bank keeps the rates read last time, with their original
  date, so the site shows them as old. The other banks are unaffected.
- A row looks wrong (buy above sell, or a middle rate more than 10% from the official one): the row is set
  aside and listed in `meta.json` under `rejected`.
- Every bank failed: nothing is written and the deploy stops, so the live site stays as it was.

## Where the rates come from

| Source | How it is used |
|---|---|
| Canadia Bank, ACLEDA Bank, Foreign Trade Bank, KB Prasac Bank, Sacombank Cambodia | Rate page read by `pipeline/banks.py`, shown and ranked |
| National Bank of Cambodia | Official daily rate through the [Frankfurter API](https://frankfurter.dev); a reference line, never ranked |
| Wing Bank | Its terms do not allow copying rates, so the site links to its page |
| MB Cambodia | Its page shows the time you open it, not when the rate was set, so it is only linked |
| Cambodian Public Bank, ABA, Phillip, Prince, Amret, BRED, Vattanac | Not read (blocked or no usable page); each is listed with a link to its own site |
| CIMB, Sathapana | Pages refuse automatic requests; mentioned on the "Where the rates come from" page |
| Currency exchangers | A hand-kept directory (`pipeline/static/changers.json`); they do not publish rates |

Every rate keeps the time the bank says it set it and a link to the page it came from.

### How rates are used

A rate is for `BASE/QUOTE` (for example `USD/KHR`), as the bank prints it. `buy` is what the bank pays for
1 BASE and is used when you hand over BASE; `sell` is what the bank charges for 1 BASE and is used when you
take BASE.

- Cash rates are ranked against cash rates. A bank's transfer rate is used, and labelled, only when the bank
  lists no cash rate for that pair.
- If a bank does not quote a pair directly, the site converts through USD or KHR at that same bank. Banks are
  never mixed.
- A rate stays in the ranking until noon on the next working day or for 36 hours, whichever is later
  (public holidays are in `pipeline/static/site.json`). Older rates are listed separately, not ranked.
- Payouts are rounded down to what a counter hands over (riel to the nearest 100). The sums use whole-number
  fractions, not floating point, so large amounts come out exact (`web/src/lib/compare.ts`).

## Run it locally

You need Python 3.11 or newer and Node 22.

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
python -m pipeline.build --out web/public/data --previous https://soksan0.github.io/PrakRate/data
cd web && npm install && npm run dev
```

The second command reads the live bank pages and writes `web/public/data/` (not committed). `--previous`
is the last published data; leave it out to start with no history.

## Tests

```bash
pytest -q                                    # the bank parsers against saved copies of each page, and the build offline
cd web && npm test                           # unit tests: ranking maths, amount input, formatting
cd web && npx playwright install chromium    # once
cd web && npm run test:e2e                   # browser tests at 1440, 768 and 375 px, in English and Khmer
```

The browser tests serve a production build with frozen data (`web/e2e/fixtures/data`) and a frozen clock, and
stub fonts, maps and Google Places, so they do not depend on the network. They check every page renders,
nothing is cut off on a phone, failed or empty data is handled, the keyboard works, and the page passes axe
accessibility checks. `web/src/lib/compare.exact.test.ts` recomputes every payout with exact fractions and
compares it with the app.

## Project layout

| Path | Purpose |
|---|---|
| `pipeline/banks.py` | One parser per bank page |
| `pipeline/nbc.py` | The official rate and a year of daily history |
| `pipeline/build.py` | Runs everything, checks rows, carries history forward, writes the JSON |
| `pipeline/static/` | Hand-kept data: `providers.json` (banks and links), `changers.json` (exchangers), `site.json` (currencies, holidays, banks not included) |
| `tests/` | Parser tests with saved bank pages in `tests/fixtures/` |
| `web/src/lib/compare.ts` | Payout and ranking |
| `web/src/pages/` | Home, results, bank page, exchangers, data page |
| `web/e2e/` | Browser tests |
| `.github/workflows/pages.yml` | Test, build and deploy to GitHub Pages |

## Currency exchangers

`pipeline/static/changers.json` lists each shop with an address and any phone, website or Telegram link
that was checked. On the site each shop is filed under a Phnom Penh district: first by its name (for
example "Toul Tompoung Branch"), then by the area label on its card, then by the Khan or Sangkat in its
address; shops with none of these are under "Other". Spelling variants and one-letter typos count as the same
place (`web/src/pages/Changers.tsx`).

Shops with a saved number show it as a call button. For the rest, an optional "Find phone number" button
can look the shop up on Google Places when a visitor taps it and shows the result without saving it
(Google's terms do not allow keeping its data). It needs a Google Cloud key restricted to this site's address
and to the Places API, set as the `GOOGLE_PLACES_KEY` repository secret, or `VITE_GOOGLE_PLACES_KEY` in
`web/.env.local` for local work. Without a key the button is hidden, which is how the live site runs today.

## Adding or fixing a bank

1. Save the bank's rate page to `tests/fixtures/<id>.html`.
2. Write a parser in `pipeline/banks.py` and add it to `BANKS`.
3. Add a test in `tests/test_banks.py` with a few rows checked by hand against the page.
4. Add the bank to `pipeline/static/providers.json` with `"listing": "public"`.

To list a bank as a link only, add it to `providers.json` with `"listing": "link"` and its website. Add its
logo as `web/public/logos/<id>.png` and its id to the `LOGOS` list in `web/src/components/ResultCard.tsx`.

## Known gaps

- The Khmer text has not been reviewed by a native speaker. The reasons shown under "Not included yet" are
  English only.
- The holiday list in `pipeline/static/site.json` has the fixed-date holidays only. Khmer New Year, Visak
  Bochea, Pchum Ben and the Water Festival move each year and still need adding.
- Tested in Chromium only (not Safari or Firefox) and not with a screen reader.
- Logos in `web/public/logos/` are each bank's own mark, used only to identify it. The Cambodian Public Bank
  logo is [File:CAMPU_BANK.jpg](https://commons.wikimedia.org/wiki/File:CAMPU_BANK.jpg) by Krinklechips,
  licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
