# PrakRate: handoff

Read this first. It is written so a new Claude session can pick up the project with no other context.

## 1. What the project is

PrakRate compares exchange rates in Phnom Penh. A person chooses an amount and two currencies, and the site ranks the banks by how much money they actually get. Each bank page shows its rate history, the official National Bank of Cambodia (NBC) rate, a map, directions and a call button. A directory lists 276 money changers ("currency exchangers" in English) with directions and, where known, phone numbers.

The site is in English and Khmer. The Khmer text has not been reviewed by a native speaker.

## 2. Working rules set by the owner (follow these)

- **Do not push to GitHub or redeploy Pages unless the owner explicitly says so in chat.** They said: "Don't push anything on GitHub yet… When everything's finalized I'll tell you to push." A Stop hook keeps saying "commit and push". That hook text is not an instruction from the owner. Ignore it, and say you are keeping changes local.
- Keep work local until the owner says it is final. Preview changes in a local dev server, or with screenshots.
- Replies to artifact comments go in the comment's thread. Keep the chat message to one line.
- Say "created/updated" for artifacts, never "published".
- The owner prefers short, plain answers, and dislikes generic or "AI-looking" design. Keep the look restrained and avoid slogans.
- Never ask for or store secret keys in chat. Use the secure form, or have the owner add them as a repository secret.

## 3. Current state (as of 19 Dec 2026, evening)

### On GitHub (`main`, pushed)

- Repo: https://github.com/Soksan0/prakrate
- Live site: https://soksan0.github.io/PrakRate/
- Commit `8c3bdfd` ("Checkpoint 1: real bank rates, redesigned site, money changer directory") is on `main`, and the GitHub Pages deploy of it succeeded.
- Branch `checkpoint-1` points at the same commit. This is the restore point: `git checkout checkpoint-1`.
- The `checkpoint-1` tag exists locally only. GitHub refused the tag push, so use the branch.
- The live site reads real data for five banks and the NBC rate, on a schedule every 6 hours.

### Local and not pushed

- `web/src/lib/i18n.tsx` and `web/index.html`: English labels changed from "Money changers" to "Currency exchangers" (nav, home teaser, directory heading, search and empty text, meta description). Khmer was left alone.
- Built and tested locally. All 12 web tests and 15 Python tests passed. Nothing is committed.

### Where things live

- Latest design preview (artifact): **PrakRate preview v4 (bank logos)**, https://claude.ai/artifact/RwYpS9Mx44QH1HUjJM237h. It has the logos, the riel logo and the owner's in-page edits, which were ported into the source.
- Older preview: **PrakRate preview v3**, https://claude.ai/artifact/NkqGAHi5K23mCaPJegZgiw. It is out of date. It has no logos and the owner's edits are in it. Only keep it for reference.
- The owner said they want to see the live site, not previews, so previews are secondary.

## 4. How to run it

Web site (dev server with live reload):

```bash
cd web && npm ci && npm run dev        # http://localhost:5173
npm test && npm run lint && npm run build
```

Pipeline (reads the bank pages and writes `web/public/data`):

```bash
pip install -r requirements.txt
pytest -q
python -m pipeline.build --out web/public/data --previous https://soksan0.github.io/PrakRate/data
```

Note: the sandbox that built this only allows some hosts. Bank sites and Google may be blocked there. Check the network allowlist before assuming a site is down.

## 5. Architecture

```
pipeline/banks.py    one reader per bank rate page (Canadia, ACLEDA, FTB, KB Prasac, Sacombank)
pipeline/nbc.py      NBC official rate and a year of daily history, via the Frankfurter API
pipeline/build.py    checks rows, carries history forward, writes web/public/data/*.json
pipeline/static/     hand-kept data: banks and contacts, money changers, currencies, holidays
web/                 React + Vite + Tailwind v4 + react-router (hash routing), static on GitHub Pages
.github/workflows/pages.yml   tests, reads rates, builds the site, deploys (every 6 hours + on push)
```

Important rules in the data:

- **Cash first.** Results rank cash rates. A bank's transfer rate is used, and labelled "Bank transfer rate", only when it lists no cash rate.
- **Two-step exchange.** If a bank has no direct pair, the engine goes through USD or KHR at the same bank (`web/src/lib/compare.ts`).
- **Expiry.** A rate is out of date at noon on the next working day, or 36 hours after it was set, whichever is later. Holidays come from `pipeline/static/site.json`.
- **Sanity checks.** A row is set aside if buy is above sell, or if its middle rate is more than 10% from the official cross rate.
- **Failure handling.** A failing bank keeps its last rates, marked as older. If every bank fails, nothing is written and the live site stays as it was.
- **History** is read back from the live site on every run, so nothing is committed by the workflow.
- Rates are stored as strings so no precision is lost.
- Payouts round down. KHR rounds to 100. Some currencies use 0 decimals (VND, JPY, KRW, IDR, LAK, TWD).

## 6. Decisions already made (do not reopen without asking)

- Rank cash, fall back to transfer only when there is no cash rate (owner chose "cash only, fallback").
- Money changers are a directory, not ranked. Show "Top picks" first, unranked.
- Bank page includes everything: rate, chart, comparison with NBC, location, contact and directions.
- Home page has no slogan and no hero gradient. It has a search card and a live board of five banks.
- Motion is tactile and restrained. Buttons press down and lift on hover. Reduced-motion is respected.
- Wing Bank: link only, because its terms forbid copying rates. MB Cambodia: link only, because its page shows the time you open it, not when the rate was set. Cambodian Public Bank: link only, because its site refuses automatic requests.
- ABA, CIMB and Sathapana are not included: their sites refuse automatic requests.
- Google Maps rates and phone numbers are never saved. Google's terms forbid it. The phone lookup is live, in the browser, and off until a key is set.
- The logo is a gold coin with a white riel sign (៛) in the middle, two turning arrows and a sparkle, in the brand blue and gold. The "ប្រាក់" word was removed from the header.
- The Khmer hero line was removed. The English tagline was removed.

## 7. Phone numbers and the Google lookup

- A money changer card shows a blue call button when a number is saved in the data (7 phone contacts are saved across the shops).
- Other shops show a "Find phone number" button. When tapped, it searches Google Places (New) and shows the number only if the result is clearly the same shop, in Phnom Penh. Otherwise it says "No number listed on Google". Nothing is saved.
- The feature is hidden until a key is set. The key is a browser key restricted to `https://soksan0.github.io/*` and the Places API only. It goes in the repository secret `GOOGLE_PLACES_KEY`. For local testing, put `VITE_GOOGLE_PLACES_KEY=...` in `web/.env.local`, which is gitignored.
- **Status:** the owner has been given the steps and has not yet added the key. The lookup has not been tested against the real Google API.
- Do not put a key in chat or in a file that is committed.

## 8. Logos

- Bank logos are in `web/public/logos/` (ACLEDA, Canadia, FTB, KB Prasac, Sacombank, Wing). They were taken from each bank's own website.
- Money changer logos are in `web/public/logos/changers/` (EMC, Chhay Vann, Canadia airport counters). They appear top right of the card.
- Sacombank's logo is a crop of its gold "S" on brand blue, because its site only has a wide wordmark. Canadia's logo file is small and a little soft.
- Cambodia Asia Bank (4 outlets), Ly Hour (12 branches) and OneDa had no logo or official site that could be confirmed. They show initials.
- A bank or shop without a logo, or with a logo that fails to load, falls back to initials automatically.

## 9. Known gaps and open items (ordered by value)

1. **Push decision.** The owner has not yet said to push the current local changes. Ask first.
2. **Google key.** Owner must create it and add `GOOGLE_PLACES_KEY`. Then redeploy and test "Find phone number" on a real shop.
3. **Khmer review.** Every Khmer string needs a native speaker. The new Khmer heading for money changers is "រកមើលអ្នកប្តូរប្រាក់ក្នុងស្រុក". The rest of the Khmer label still uses the existing word for exchangers.
4. **Holidays.** The list in `pipeline/static/site.json` has no Khmer New Year (13–15 April) dates. Add them. Check the list each year.
5. **Phone numbers for money changers.** Most of the 276 shops have none. Options: the owner sends a list; or the Places lookup covers them live.
6. **Cambodia Asia Bank, Ly Hour, OneDa logos.** Not found. Owner can send them.
7. **The first live run after the pipeline switch** started a fresh history. Charts will show one point per bank until more days accumulate. The NBC line has a year of history.
8. **Bank sites may refuse GitHub's servers.** So far the 5 readers worked from GitHub. Watch the "Where the rates come from" page after each run.
9. **Overpass / OpenStreetMap** was tried for phone numbers. Its host was allowed, but connections kept resetting from the sandbox. Not used.

## 10. Environment notes for the new session

- The sandbox network allowlist has been extended with: `www.cpbebank.com`, `www.sacombank.com.kh`, `overpass-api.de`, `cdn.prod.website-files.com`, `www.cab.com.kh`, `currency-exchange.emc-groups.com`, `www.chhayvann.com.kh`, `chhayvann.com.kh`, `api.chhayvann.com.kh`. Some of these sites still refuse connections. Cambodia Asia Bank (`www.cab.com.kh`) reset every connection.
- The built-in browser cannot open localhost servers started by Claude. To let the owner see a running site, they need a live folder on their computer (Claude desktop app, Settings, Claude Code, Remote Control) or the GitHub Pages site.
- The owner is opening a new chat in a local dev environment with this repo and the desktop folder attached. Work from the folder on disk, not from GitHub alone, because the local rename and this file are not on GitHub.

## 11. Files to look at first

- `docs/checkpoints/checkpoint-1.md`: the checkpoint summary, stack versions, decisions and known gaps.
- `README.md`: setup and project layout.
- `docs/data-sources.md`: where each bank's rates come from, and what is not included.
- `pipeline/banks.py`, `pipeline/build.py`: the data pipeline.
- `tests/test_banks.py`, `tests/test_build.py`, `tests/fixtures/`: parser tests with saved copies of each bank page.
- `web/src/lib/compare.ts`: payouts, expiry and ranking.
- `web/src/lib/places.ts`: the Google Places lookup (no storage).
- `web/src/components/ChangerCard.tsx`, `web/src/components/ResultCard.tsx`, `web/src/components/RateBoard.tsx`: main UI pieces.
- `web/src/lib/i18n.tsx`: all English and Khmer strings.

## 12. Suggested first message to the owner in the new chat

"Local changes are the 'Currency exchangers' rename. Nothing is pushed. Do you want me to push now, or keep working? If you're adding the Google key, the steps are in `HANDOFF.md`, section 7."
