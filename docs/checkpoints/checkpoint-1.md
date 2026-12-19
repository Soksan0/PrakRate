# Checkpoint 1 (19 Dec 2026)

Tagged `checkpoint-1`. To go back to exactly this version: `git checkout checkpoint-1`.

This is the first version with real bank rates, the redesigned interface and the money changer directory.
It replaces the demo prototype that was on GitHub Pages before.

## What is in it

**Site (`web/`)**
- Home: search card beside a live US dollar to riel board for five banks, with the best buy and sell lit gold.
- Results: banks ranked by how much money you get. Cash rates first; a bank's transfer rate is used, and labelled, only when it lists no cash rate. Two-step exchange through USD or KHR at the same bank when no direct pair exists.
- Bank page: rate chart with the official National Bank of Cambodia line, every published rate, head office map, directions, branch list and a call button.
- Money changers: 276 shops by area with search, phone numbers where known, Google Maps directions, and a "Find phone number" button that looks a number up live on Google Places when a key is configured (nothing is stored).
- English and Khmer. The Khmer text still needs a native-speaker review.
- Bank logos (from each bank's own website) on the board, results, bank pages and the sources panel; logos for three money changers (EMC, Chhay Vann, Canadia airport counters).

**Pipeline (`pipeline/`)**: reads each bank's rate page, checks the rows and writes the JSON the site loads.
- `banks.py`: parsers for Canadia, ACLEDA, FTB, KB Prasac, Sacombank. A changed page raises `ParseError` instead of producing wrong numbers.
- `nbc.py`: official rate and a year of daily history through the Frankfurter API.
- `build.py`: sets aside rows with buy above sell or more than 10% from the official rate, carries history forward from the live site, keeps a bank's last rates if its page fails, and writes nothing if every bank fails.
- `static/`: hand-kept banks and contacts (`providers.json`), money changers (`changers.json`), currencies, holidays and the not-included list (`site.json`).
- Runs in GitHub Actions every 6 hours. History is read back from the live site, so nothing is committed by the workflow.

## Tech stack and dependencies

| Part | Choice | Version |
|---|---|---|
| Site | React, React Router (hash routing), Tailwind CSS v4, Vite, TypeScript | React 19.3, Router 7.18, Tailwind 4.3, Vite 8.4, TypeScript 7.0 |
| Site tests and lint | Vitest, oxlint | Vitest 5.1, oxlint 1.97 |
| Pipeline | Python, httpx; tests with pytest | Python 3.12 in CI (3.11+ required), httpx 0.27+, pytest 8+ |
| Fonts | Archivo (Latin), Kantumruy Pro (Khmer), from Google Fonts | |
| Hosting | GitHub Pages, deployed by `.github/workflows/pages.yml` | Node 22 in CI |
| Data sources | Bank websites; Frankfurter API for the NBC official rate | |
| Optional | Google Places API (New), browser key | `GOOGLE_PLACES_KEY` repository secret |

Exact versions are pinned in `web/package-lock.json`; Python ranges are in `requirements.txt`.

## Decisions made

- Rank cash rates; fall back to the transfer rate only when a bank lists no cash rate.
- No "demo" banner; every rate shows when the bank set it and where it came from.
- Money changers don't publish rates, so they are a directory (contacts and maps), not part of the ranking.
- Rates from Google Maps are not stored: Google's terms don't allow it, so phone lookup is live.
- Wing and MB are links only (Wing's terms forbid copying; MB's page shows the time you open it). Cambodian Public Bank is a link because its site doesn't answer automatic requests.

## Known gaps

- ABA, CIMB and Sathapana block automatic requests, so they are not included.
- Cambodia Asia Bank's site refused connections from the build environment, so its four outlets have no logo.
- Most money changers have no phone number or logo; the data came from public listings and a research pass on 19 Dec 2026.
- The holiday list has no Khmer New Year dates yet.
- The bank sites may refuse requests from GitHub's servers; a refused bank shows as failed on the "Where the rates come from" page and keeps its last rates.
- Khmer strings are unreviewed.
