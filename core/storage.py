"""SQLite storage. Quotes are append-only: a new collection is a new row, so history
is never lost and every correction is traceable."""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime
from pathlib import Path

from .models import Branch, Provider, Quote, TxnType, Verification

SCHEMA = """
CREATE TABLE IF NOT EXISTS providers (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS branches (id TEXT PRIMARY KEY, provider_id TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id TEXT NOT NULL, branch_id TEXT, base TEXT NOT NULL, quote TEXT NOT NULL,
  buy REAL NOT NULL, sell REAL NOT NULL, txn_type TEXT NOT NULL,
  collected_at TEXT NOT NULL, source TEXT NOT NULL, verification TEXT NOT NULL,
  fee_pct REAL NOT NULL DEFAULT 0, fee_flat REAL NOT NULL DEFAULT 0,
  min_amount REAL, max_amount REAL, conditions TEXT NOT NULL DEFAULT '', ttl_hours REAL NOT NULL DEFAULT 24
);
CREATE INDEX IF NOT EXISTS ix_quotes_key ON quotes(provider_id, base, quote, txn_type, collected_at);
CREATE TABLE IF NOT EXISTS reference_rates (
  kind TEXT NOT NULL, base TEXT NOT NULL, quote TEXT NOT NULL, day TEXT NOT NULL,
  rate REAL NOT NULL, source TEXT NOT NULL, PRIMARY KEY (kind, base, quote, day)
);
CREATE TABLE IF NOT EXISTS adapter_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, adapter TEXT NOT NULL, ran_at TEXT NOT NULL,
  ok INTEGER NOT NULL, quotes INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT ''
);
"""


class Store:
    def __init__(self, path: str | Path = ":memory:"):
        self.db = sqlite3.connect(str(path))
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)

    # --- write ---
    def upsert_provider(self, p: Provider) -> None:
        self.db.execute("INSERT OR REPLACE INTO providers VALUES (?,?)", (p.id, json.dumps(p.__dict__)))

    def upsert_branch(self, b: Branch) -> None:
        self.db.execute("INSERT OR REPLACE INTO branches VALUES (?,?,?)", (b.id, b.provider_id, json.dumps(b.__dict__)))

    def add_quote(self, q: Quote) -> None:
        self.db.execute(
            "INSERT INTO quotes (provider_id,branch_id,base,quote,buy,sell,txn_type,collected_at,source,"
            "verification,fee_pct,fee_flat,min_amount,max_amount,conditions,ttl_hours) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (q.provider_id, q.branch_id, q.base, q.quote, q.buy, q.sell, q.txn_type.value,
             q.collected_at.isoformat(), q.source, q.verification.value, q.fee_pct, q.fee_flat,
             q.min_amount, q.max_amount, q.conditions, q.ttl_hours))

    def set_reference(self, kind: str, base: str, quote: str, day: str, rate: float, source: str) -> None:
        self.db.execute("INSERT OR REPLACE INTO reference_rates VALUES (?,?,?,?,?,?)",
                        (kind, base, quote, day, rate, source))

    def log_run(self, adapter: str, ran_at: datetime, ok: bool, quotes: int, error: str = "") -> None:
        self.db.execute("INSERT INTO adapter_runs (adapter,ran_at,ok,quotes,error) VALUES (?,?,?,?,?)",
                        (adapter, ran_at.isoformat(), int(ok), quotes, error))

    def commit(self) -> None:
        self.db.commit()

    # --- read ---
    def providers(self) -> list[Provider]:
        return [Provider(**json.loads(r["data"])) for r in self.db.execute("SELECT data FROM providers ORDER BY id")]

    def branches(self) -> list[Branch]:
        return [Branch(**json.loads(r["data"])) for r in self.db.execute("SELECT data FROM branches ORDER BY id")]

    @staticmethod
    def _row_to_quote(r: sqlite3.Row) -> Quote:
        return Quote(r["provider_id"], r["branch_id"], r["base"], r["quote"], r["buy"], r["sell"],
                     TxnType(r["txn_type"]), datetime.fromisoformat(r["collected_at"]), r["source"],
                     Verification(r["verification"]), r["fee_pct"], r["fee_flat"], r["min_amount"],
                     r["max_amount"], r["conditions"], r["ttl_hours"])

    def all_quotes(self) -> list[Quote]:
        return [self._row_to_quote(r) for r in self.db.execute("SELECT * FROM quotes ORDER BY collected_at")]

    def latest_quotes(self) -> list[Quote]:
        """Most recent row per (provider, branch, pair, txn type)."""
        rows = self.db.execute("""
            SELECT q.* FROM quotes q JOIN (
              SELECT provider_id, COALESCE(branch_id,'') b, base, quote, txn_type, MAX(collected_at) m
              FROM quotes GROUP BY provider_id, b, base, quote, txn_type) x
            ON q.provider_id=x.provider_id AND COALESCE(q.branch_id,'')=x.b AND q.base=x.base
               AND q.quote=x.quote AND q.txn_type=x.txn_type AND q.collected_at=x.m
            ORDER BY q.provider_id, q.base, q.quote""").fetchall()
        return [self._row_to_quote(r) for r in rows]

    def reference(self) -> list[sqlite3.Row]:
        return self.db.execute("SELECT * FROM reference_rates ORDER BY kind, base, quote, day").fetchall()

    def runs(self) -> list[sqlite3.Row]:
        return self.db.execute("SELECT * FROM adapter_runs ORDER BY id DESC LIMIT 50").fetchall()
