# PrakRate

Compares what Phnom Penh banks pay for foreign currency, ranked by how much money you actually get. Pick an amount and two currencies and the banks are listed best first, each with the National Bank of Cambodia's official rate for comparison. A separate directory lists 276 currency exchangers with directions. English and Khmer.

**Live site: <https://soksan0.github.io/PrakRate/>**

![Ranking of five banks for 500 USD to KHR, with the official rate beside it](docs/screenshot.png)

*Example using saved rates from 19 December 2026.*

## Why I built it

Visitors to Phnom Penh have no easy way to see which counter pays the most. Banks each publish rates on their own page, in different formats, with no fees shown.

## Design decisions

- **No server, no database.** GitHub Actions reads the banks' public rate pages every 6 hours, writes JSON, and publishes it with the site to GitHub Pages. History is carried forward by downloading the data the live site already serves.
- **Wrong numbers are worse than no numbers.** Each bank has its own parser that raises an error when the page stops looking as expected. A failed bank keeps its last rates, shown as old. A row that looks wrong (buy above sell, or far from the official rate) is set aside and listed.
- **Only rank what is comparable.** Cash rates are ranked against cash rates, a bank is never mixed with another, and rates past their freshness window are listed apart, not ranked.
- **Exact sums.** Payouts use whole-number fractions and are rounded down to what a counter hands over.
- **Respect the sources.** Banks whose terms forbid copying, or whose pages block automatic requests, are linked, not scraped.

## How I used AI agents

Built with Claude Code under my direction. Checks that guard the output: parser tests against saved bank pages, a test that recomputes every payout with exact fractions, and browser tests at three screen sizes in both languages.

## Run it

Needs Python 3.11+ and Node 22.

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
python -m pipeline.build --out web/public/data --previous https://soksan0.github.io/PrakRate/data
cd web && npm install && npm run dev
```

Tests: `pytest -q`, then `cd web && npm test` and `npm run test:e2e`.

## Known limits

- The Khmer text has not been reviewed by a native speaker.
- Movable public holidays (Khmer New Year, Pchum Ben, Water Festival) are not in the holiday list yet.
- Five banks are ranked. The rest are linked only. Exchangers publish no rates, so they are a hand-kept directory.
- Tested in Chromium only, and not with a screen reader.

More detail: [`docs/details.md`](docs/details.md).
