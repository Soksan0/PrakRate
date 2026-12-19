# PrakRate

Compare foreign-exchange rates from banks and money changers in Phnom Penh, ranked by
**what you actually receive**. Flight-search style: choose what you have and what you
want, see providers best-first, then open one for branches, map, rate history and
reference rates.

> **Prototype with DEMO data.** All provider rates are simulated. No provider partnerships,
> live integrations or licence verification exist yet. See [docs/data-sources.md](docs/data-sources.md).

## Architecture

```
adapters (seed, Frankfurter, scraper stubs)
      ↓  acquisition: one failing source never stops the run
core/  normalize → validate → compare      pure Python, tested
      ↓
SQLite (append-only quote history)          storage
      ↓
pipeline/export.py → web/public/data/*.json
      ↓
web/  React SPA (static, GitHub Pages)      presentation
      payout.ts mirrors core/compare.py and is checked against the same tests/vectors.json
```

GitHub Pages only serves static files, so the pipeline runs in GitHub Actions every
6 hours and the site reads the exported JSON. The `core` package has no web framework
dependency, so a FastAPI layer can wrap it later (e.g. on Vercel or Fly) without
rewriting business logic.

### Rate convention (read before touching the engine)

A quote is for `BASE/QUOTE` (e.g. `USD/KHR`):

- `buy`: QUOTE units the provider pays for 1 BASE. Used when the **customer sells BASE**.
- `sell`: QUOTE units the provider charges for 1 BASE. Used when the **customer buys BASE**.

`fee_flat`, `min_amount` and `max_amount` are in BASE units. Cross rates are never
synthesised: a pair is comparable only if the provider quotes it directly.

Ranking rules: sort by payout; **expired** quotes (older than `ttl_hours`, default 24 h)
and **indicative** quotes are never ranked; quotes outside min/max are excluded. Excluded
quotes stay visible under "Not in ranking" with the reason.

## Run locally

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

```bash
pytest -q
```

```bash
python -m pipeline.export            # add --offline to skip the Frankfurter call
```

```bash
cd web && npm install && npm test && npm run dev
```

## Deploy to GitHub Pages

1. Push to `main`.
2. In the repo: **Settings → Pages → Source: GitHub Actions**.
3. The `Build & deploy` workflow tests, exports data, builds and publishes. It also re-runs
   every 6 hours to refresh data.

The app uses a relative base path and hash routing, so it works under any repo name.

## Project layout

| Path | Purpose |
|---|---|
| `core/models.py` | Provider, Branch, Quote, verification and freshness enums |
| `core/compare.py` | Payout engine and ranking |
| `core/freshness.py` | Fresh (< 6 h) / stale / expired classification |
| `core/storage.py` | SQLite, append-only quote history |
| `core/adapters/` | `seed.py` (demo), `frankfurter.py` (mid-market), `scrapers.py` (disabled stubs) |
| `pipeline/export.py` | Runs adapters, exports JSON |
| `tests/` | pytest suite + `vectors.json` shared with the TypeScript tests |
| `web/src/pages/` | Home, Results, Provider, Admin (data health) |
| `web/src/lib/payout.ts` | TS port of the engine |

## Next steps

- Contact providers and replace demo data with permitted sources (Phase 1 validation).
- Enable a scraper only after its terms-of-use review (see `core/adapters/scrapers.py`).
- Native-speaker review of Khmer strings (`web/src/lib/i18n.tsx`).
- FastAPI wrapper + Postgres when moving off static hosting; admin write workflows.
