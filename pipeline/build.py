"""Read every bank's rate page and the NBC official rate, then write the site's JSON files.

    python -m pipeline.build --out web/public/data --previous https://soksan0.github.io/PrakRate/data

--previous is the last published data (a folder or a URL). History is carried forward from
it, and a bank whose page can't be read this time keeps the rates read last time, with
their original date, so the site shows them as old instead of dropping the bank.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

import httpx

from . import nbc
from .banks import BANKS, ParseError, Row

STATIC = Path(__file__).parent / "static"
HISTORY_DAYS = 400
# A row is set aside when its middle rate is this far from the NBC official cross rate.
# Cash rates for less traded notes are wide (riel-dong notes run about 13% either side),
# so the check looks at the middle of buy and sell, which stays close for honest rows.
MAX_GAP = 0.10
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko)",
           "Accept-Language": "en"}


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(microsecond=0)


def load_previous(src: str | None, get: Callable[[str], str]) -> dict[str, object]:
    """rates, history and reference from the last published data; missing or old-format files are skipped."""
    out: dict[str, object] = {}
    if not src:
        return out
    for name in ("rates", "history", "reference"):
        where = f"{src.rstrip('/')}/{name}.json"
        try:
            raw = get(where) if where.startswith("http") else Path(where).read_text(encoding="utf-8")
            out[name] = json.loads(raw)
        except Exception as e:  # noqa: BLE001 - a missing file only means a fresh start
            print(f"previous {name}: not used ({e})", file=sys.stderr)
    if not (isinstance(out.get("history"), dict) and out["history"].get("version") == 2):
        out.pop("history", None)
    if not isinstance(out.get("rates"), list):
        out.pop("rates", None)
    if not (isinstance(out.get("reference"), dict) and "latest" in out["reference"]):
        out.pop("reference", None)
    return out


def check(row: Row, latest: dict[str, float]) -> str | None:
    """Why a row can't be used, or None when it looks right."""
    buy = float(row.buy) if row.buy else None
    sell = float(row.sell) if row.sell else None
    if buy and sell and buy > sell:
        return "buy is higher than sell, so the columns may be swapped"
    if row.base in latest and row.quote in latest:
        official = latest[row.quote] / latest[row.base]
        mid = (buy + sell) / 2 if buy and sell else (buy or sell)
        if mid and abs(mid / official - 1) > MAX_GAP:
            return f"{mid:g} is more than {MAX_GAP:.0%} away from the official {official:.6g}"
    return None


def build(out_dir: str, previous: str | None = None, now: datetime | None = None,
          get: Callable[[str], str] | None = None, client: httpx.Client | None = None) -> dict:
    now = now or _now()
    client = client or httpx.Client(headers=HEADERS, timeout=30, follow_redirects=True)

    def fetch(url: str) -> str:
        r = client.get(url)
        r.raise_for_status()
        return r.text

    get = get or fetch
    site = json.loads((STATIC / "site.json").read_text(encoding="utf-8"))
    currencies: list[str] = site["currencies"]
    prev = load_previous(previous, get)
    read_at = now.isoformat()

    # Official rate first: the bank rows are checked against it.
    sources = []
    try:
        reference = nbc.reference(client, currencies, now.date())
        sources.append(dict(id="nbc", name="National Bank of Cambodia (via Frankfurter)", url=nbc.NBC_PAGE,
                            read_at=read_at, ok=True, count=len(reference["latest"]), note=""))
    except Exception as e:  # noqa: BLE001
        reference = prev.get("reference") or {"source": "", "source_url": nbc.NBC_PAGE, "latest_day": "",
                                              "latest": {}, "history": {}}
        sources.append(dict(id="nbc", name="National Bank of Cambodia (via Frankfurter)", url=nbc.NBC_PAGE,
                            read_at=read_at, ok=False, count=len(reference["latest"]),
                            note="Could not read the official rate this time; showing the last one read."))
        print(f"nbc: {e}", file=sys.stderr)
    latest = reference["latest"]

    rates: list[dict] = []
    rejected: list[dict] = []
    for bank in BANKS:
        try:
            page = bank.parse(get(bank.url))
            if page.published_at > now + timedelta(hours=2):
                raise ParseError(f"update time {page.published_at.isoformat()} is in the future")
            rows = []
            for r in page.rows:
                if r.base not in currencies or r.quote not in currencies or not (r.buy or r.sell):
                    continue
                why = check(r, latest)
                if why:
                    rejected.append(dict(provider=bank.id, pair=f"{r.base}/{r.quote}", channel=r.channel, why=why))
                    continue
                rows.append(dict(provider=bank.id, base=r.base, quote=r.quote, channel=r.channel,
                                 buy=r.buy, sell=r.sell, published_at=page.published_at.isoformat(),
                                 has_time=True, source_url=bank.url))
            if not rows:
                raise ParseError("no usable rates on the page")
            rates += rows
            sources.append(dict(id=bank.id, name=bank.name, url=bank.url, read_at=read_at, ok=True,
                                count=len(rows), note=""))
        except Exception as e:  # noqa: BLE001 - one bank failing must not stop the others
            kept = [r for r in prev.get("rates", []) if r.get("provider") == bank.id]
            rates += kept
            sources.append(dict(id=bank.id, name=bank.name, url=bank.url, read_at=read_at, ok=False, count=len(kept),
                                note="Could not read the rates page this time"
                                     + ("; showing the rates read before." if kept else ".")))
            print(f"{bank.id}: {type(e).__name__}: {e}", file=sys.stderr)

    if not rates:
        raise SystemExit("No bank rates at all, so nothing was written. The last published data stays live.")
    rates.sort(key=lambda r: (r["provider"], r["base"], r["quote"], r["channel"]))

    # History: one point per bank, pair and channel each time the bank publishes a new rate.
    history: dict[str, list] = dict(prev.get("history", {}).get("rates", {}))
    for r in rates:
        key = f"{r['provider']}|{r['base']}/{r['quote']}|{r['channel']}"
        points = list(history.get(key, []))
        if not points or points[-1][0] != r["published_at"]:
            points.append([r["published_at"], r["buy"], r["sell"], r["has_time"], r["source_url"]])
        history[key] = points
    oldest = now - timedelta(days=HISTORY_DAYS)
    read = {b.id for b in BANKS}
    history = {k: kept for k, v in sorted(history.items())
               if k.split("|")[0] in read and (kept := [p for p in v if datetime.fromisoformat(p[0]) >= oldest])}

    meta = dict(generated_at=read_at, currencies=currencies, holidays=site["holidays"], sources=sources,
                rejected=rejected, not_included=site["not_included"])

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    def write(name: str, data: object) -> None:
        (out / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    write("meta", meta)
    write("rates", rates)
    write("reference", reference)
    write("history", {"version": 2, "rates": history})
    for name in ("providers", "changers"):  # hand-kept, pretty-printed in the repo; written compact for the site
        write(name, json.loads((STATIC / f"{name}.json").read_text(encoding="utf-8")))
    return meta


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--out", default="web/public/data")
    ap.add_argument("--previous", help="folder or URL of the last published data")
    a = ap.parse_args(argv)
    meta = build(a.out, a.previous)
    for s in meta["sources"]:
        print(f"{'ok ' if s['ok'] else 'FAIL'} {s['id']:<10} {s['count']:>3} rates  {s['note']}")
    for r in meta["rejected"]:
        print(f"set aside {r['provider']} {r['pair']} {r['channel']}: {r['why']}")


if __name__ == "__main__":
    main()
