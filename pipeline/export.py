"""Run adapters -> append to SQLite -> export static JSON for the web app.

    python -m pipeline.export [--db data/prakrate.db] [--out web/public/data] [--offline]
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from core.adapters import frankfurter, scrapers, seed as seedmod
from core.models import SUPPORTED_CURRENCIES, SUPPORTED_PAIRS
from core.storage import Store


def run(db_path: str, out_dir: str, offline: bool = False, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc).replace(microsecond=0)
    Path(out_dir).mkdir(parents=True, exist_ok=True)
    if db_path != ":memory:":
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        Path(db_path).unlink(missing_ok=True)  # prototype: demo data is regenerated each run
    store = Store(db_path)

    anchor = dict(seedmod.ANCHOR)
    mid_source = "seed"
    if not offline:
        try:
            _, r = frankfurter.fetch_usd_mid()
            anchor.update({"USDTHB": r["THB"], "USDSGD": r["SGD"], "EURUSD": 1 / r["EUR"]})
            mid_source = "frankfurter"
            store.log_run("frankfurter", now, True, 0)
        except Exception as e:  # one failing source must not stop the export
            store.log_run("frankfurter", now, False, 0, str(e)[:200])
    seedmod.seed(store, now, anchor)
    store.log_run("seed", now, True, len(store.all_quotes()))

    for cls in scrapers.ALL_STUBS:
        a = cls()
        if not a.enabled:
            store.log_run(a.name, now, False, 0, "disabled: pending terms-of-use review")
            continue
        try:
            for q in a.fetch(now):
                store.add_quote(q)
            store.log_run(a.name, now, True, 0)
        except Exception as e:
            store.log_run(a.name, now, False, 0, str(e)[:200])
    store.commit()

    out = Path(out_dir)
    providers = []
    branches = store.branches()
    for p in store.providers():
        d = dict(p.__dict__)
        d["branches"] = [b.__dict__ for b in branches if b.provider_id == p.id]
        providers.append(d)

    quotes = [q.to_dict() for q in store.latest_quotes()]

    history: dict[str, list] = {}
    for q in store.all_quotes():
        key = f"{q.provider_id}|{q.base}/{q.quote}|{q.txn_type.value}"
        history.setdefault(key, []).append([q.collected_at.isoformat(), q.buy, q.sell])

    ref: dict[str, dict[str, list]] = {}
    for r in store.reference():
        ref.setdefault(f"{r['base']}/{r['quote']}", {}).setdefault(r["kind"], []).append([r["day"], r["rate"]])

    meta = {
        "generated_at": now.isoformat(),
        "demo": True,
        "mid_market_source": mid_source,
        "currencies": list(SUPPORTED_CURRENCIES),
        "pairs": [f"{b}/{q}" for b, q in SUPPORTED_PAIRS],
        "adapter_runs": [dict(r) for r in store.runs()],
    }
    for name, obj in [("meta", meta), ("providers", providers), ("quotes", quotes),
                      ("history", history), ("reference", ref)]:
        (out / f"{name}.json").write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False))
    return meta


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default="data/prakrate.db")
    ap.add_argument("--out", default="web/public/data")
    ap.add_argument("--offline", action="store_true")
    a = ap.parse_args()
    m = run(a.db, a.out, a.offline)
    print(f"exported at {m['generated_at']} (mid-market: {m['mid_market_source']})")
