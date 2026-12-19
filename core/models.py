"""Domain model. Rate convention (the single most error-prone part of FX):

A Quote is for a pair BASE/QUOTE, e.g. USD/KHR.
  buy  = QUOTE units the *provider pays* to acquire 1 BASE   (customer sells BASE)
  sell = QUOTE units the *provider charges* to give 1 BASE   (customer buys BASE)
Normally buy < sell. Never compare a buy rate with a sell rate.
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict
from datetime import datetime
from enum import Enum


class TxnType(str, Enum):
    CASH = "cash"
    TRANSFER = "transfer"


class Verification(str, Enum):
    PROVIDER_CONFIRMED = "provider_confirmed"
    AUTO_AUTHORIZED = "auto_authorized"
    COMMUNITY = "community"
    INDICATIVE = "indicative"   # reference-only, never ranked as "best"
    DEMO = "demo"               # seeded sample data


class Freshness(str, Enum):
    FRESH = "fresh"
    STALE = "stale"
    EXPIRED = "expired"


SUPPORTED_CURRENCIES = ("USD", "KHR", "THB", "VND", "SGD", "EUR")
# Direct pairs (BASE, QUOTE). Cross-rates via a third currency are never synthesised.
SUPPORTED_PAIRS = (
    ("USD", "KHR"), ("EUR", "KHR"), ("THB", "KHR"), ("VND", "KHR"), ("SGD", "KHR"),
    ("USD", "THB"), ("USD", "VND"), ("USD", "SGD"), ("EUR", "USD"),
)


@dataclass
class Branch:
    id: str
    provider_id: str
    name: str
    area: str
    address: str
    lat: float
    lng: float
    phone: str = ""
    hours: str = ""
    verified: bool = False


@dataclass
class Provider:
    id: str
    name: str
    kind: str                      # "bank" | "money_changer"
    website: str = ""
    phone: str = ""
    social: str = ""
    currencies: list[str] = field(default_factory=list)
    txn_types: list[str] = field(default_factory=list)
    licence_note: str = "Licence status not independently verified by PrakRate."
    description: str = ""


@dataclass
class Quote:
    provider_id: str
    branch_id: str | None
    base: str
    quote: str
    buy: float
    sell: float
    txn_type: TxnType
    collected_at: datetime
    source: str                    # e.g. "seed", "frankfurter", "scrape:aba"
    verification: Verification
    fee_pct: float = 0.0           # % of amount taken by provider
    fee_flat: float = 0.0          # flat fee, in BASE currency units
    min_amount: float | None = None  # in BASE currency units
    max_amount: float | None = None
    conditions: str = ""
    ttl_hours: float = 24.0        # beyond this the quote is expired

    def to_dict(self) -> dict:
        d = asdict(self)
        d["txn_type"] = self.txn_type.value
        d["verification"] = self.verification.value
        d["collected_at"] = self.collected_at.isoformat()
        return d
