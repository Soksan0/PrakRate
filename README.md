# PrakRate

Compare exchange rates from banks in Phnom Penh, ranked by how much money you get.
Choose what you have and what you want, see the banks best-first, then open one for its
rate history, the official rate, its head office on a map and its phone number. A
directory of money changers with phone numbers and directions sits beside it.

Live site: <https://soksan0.github.io/PrakRate/>

## How it works

```
pipeline/banks.py   one reader per bank rate page (Canadia, ACLEDA, FTB, KB Prasac, Sacombank)
pipeline/nbc.py     National Bank of Cambodia official rate, through the Frankfurter API
pipeline/build.py   checks every row, carries history forward, writes web/public/data/*.json
      ↓
web/                React site (static, GitHub Pages); ranking runs in the browser
```

GitHub Pages only serves static files, so the pipeline runs in GitHub Actions every
6 hours. Each run reads the last published data from the live site, so rate history
grows without committing anything back to the repository.

What the build does when something goes wrong:

- **A bank's page changed or didn't answer.** That bank keeps the rates read last time,
  with their original date, so the site shows them as old. The other banks are unaffected.
- **A row looks wrong.** Rows where buy is above sell, or whose middle rate is more than
  10% from the official cross rate, are set aside and listed in `meta.json` under `rejected`.
- **Every bank failed.** Nothing is written and the deploy stops, so the live site stays as it was.

### Rate convention

A rate is for `BASE/QUOTE` (e.g. `USD/KHR`), as the bank prints it:

- `buy`: QUOTE the bank pays for 1 BASE. Used when the customer sells BASE.
- `sell`: QUOTE the bank charges for 1 BASE. Used when the customer buys BASE.

`channel` is `cash` (notes at the counter) or `transfer`. The site ranks cash rates and
falls back to a bank's transfer rate, labelled as such, only when the bank lists no cash
rate. A rate is out of date at noon on the next working day (holidays in
`pipeline/static/site.json`) or 36 hours after it was set, whichever is later.

## Run locally

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

```bash
pytest -q
```

```bash
python -m pipeline.build --out web/public/data --previous https://soksan0.github.io/PrakRate/data
```

```bash
cd web && npm install && npm test && npm run dev
```

## Project layout

| Path | Purpose |
|---|---|
| `pipeline/banks.py` | A parser per bank page; raises `ParseError` when a page no longer looks as expected |
| `pipeline/nbc.py` | NBC official rate and a year of daily history |
| `pipeline/build.py` | Runs everything, checks rows, keeps history, writes the JSON |
| `pipeline/static/` | Hand-kept data: banks and their contacts, money changers, currencies, holidays |
| `tests/` | Parsers against saved copies of each bank page, and the build offline |
| `web/src/lib/compare.ts` | Payout and ranking (two-step exchange through USD or KHR at the same bank) |

## Phone numbers on money changer cards

Shops with a saved number show it as a blue call button. For the rest, a "Find phone number" button
looks the shop up on Google Places when a visitor taps it, shows the number and does not save it
(Google's terms don't allow keeping its data). It needs a Google Cloud key with Places API (New) on,
restricted to HTTP referrers for the live site's address and to the Places API only. Set it as the
`GOOGLE_PLACES_KEY` repository secret for the deploy, or in `web/.env.local` as
`VITE_GOOGLE_PLACES_KEY=...` for local work. Without a key the button is hidden.

## Adding or fixing a bank

1. Save the rate page into `tests/fixtures/<id>.html`.
2. Write a parser in `pipeline/banks.py` and add it to `BANKS`.
3. Add a test in `tests/test_banks.py` with a few rows checked by hand against the page.
4. Make sure the bank is in `pipeline/static/providers.json` with `"listing": "public"`.

## Still to do

- Native-speaker review of the Khmer text (`web/src/lib/i18n.tsx`).
- Check the holiday list in `pipeline/static/site.json` each year.
- Cambodian Public Bank's page doesn't answer automatic requests, so it is listed as a link for now.
