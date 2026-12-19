"""Payout engine. Pure functions, no I/O. Mirrored in web/src/lib/payout.ts and
cross-checked through tests/vectors.json."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP

from .freshness import classify
from .models import Freshness, Quote, TxnType, Verification

RANKABLE = {
    Verification.PROVIDER_CONFIRMED, Verification.AUTO_AUTHORIZED,
    Verification.COMMUNITY, Verification.DEMO,
}


@dataclass
class Result:
    quote: Quote
    payout: float | None          # amount of `want` currency received
    effective_rate: float | None  # want units per 1 have unit, after fees
    freshness: Freshness
    rankable: bool
    reason: str = ""              # why not rankable / not applicable


def round_for(currency: str, value: float) -> float:
    """Half-up rounding (matches the TS port; Python's round() is half-even)."""
    places = Decimal(1) if currency in ("KHR", "VND") else Decimal("0.01")
    return float(Decimal(repr(value)).quantize(places, rounding=ROUND_HALF_UP))


def payout(q: Quote, have: str, want: str, amount: float) -> tuple[float | None, str]:
    """Return (payout in `want`, reason). None payout when the quote can't apply."""
    if amount <= 0:
        return None, "invalid_amount"
    # min/max/fee_flat are stored in BASE currency units; convert for the customer's side.
    base_equiv = amount if have == q.base else amount / q.sell
    if q.min_amount is not None and base_equiv < q.min_amount:
        return None, "below_minimum"
    if q.max_amount is not None and base_equiv > q.max_amount:
        return None, "above_maximum"
    flat = q.fee_flat if have == q.base else q.fee_flat * q.sell
    net = amount * (1 - q.fee_pct / 100) - flat
    if net <= 0:
        return None, "fees_exceed_amount"
    if have == q.base and want == q.quote:
        out = net * q.buy            # customer sells BASE: provider BUYS
    elif have == q.quote and want == q.base:
        out = net / q.sell           # customer buys BASE: provider SELLS
    else:
        return None, "pair_mismatch"
    return round_for(want, out), ""


def compare(quotes: list[Quote], have: str, want: str, amount: float,
            txn_type: TxnType | None, now: datetime) -> list[Result]:
    """Rank applicable quotes by payout (desc). Expired / indicative / inapplicable
    quotes are returned after the ranked ones with rankable=False so the UI can
    explain them, but never inside the ranking."""
    ranked: list[Result] = []
    other: list[Result] = []
    for q in quotes:
        if {q.base, q.quote} != {have, want}:
            continue
        if txn_type is not None and q.txn_type != txn_type:
            continue
        fr = classify(q, now)
        out, reason = payout(q, have, want, amount)
        eff = (out / amount) if out else None
        if fr is Freshness.EXPIRED:
            reason = reason or "expired"
        elif q.verification not in RANKABLE:
            reason = reason or "indicative_only"
        ok = out is not None and not reason
        res = Result(q, out, eff, fr, ok, reason)
        (ranked if ok else other).append(res)
    ranked.sort(key=lambda r: (-r.payout, r.quote.provider_id))
    return ranked + other
