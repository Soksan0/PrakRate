from __future__ import annotations

from datetime import datetime

from .models import Freshness, Quote

FRESH_HOURS = 6.0


def age_hours(q: Quote, now: datetime) -> float:
    return (now - q.collected_at).total_seconds() / 3600


def classify(q: Quote, now: datetime) -> Freshness:
    a = age_hours(q, now)
    if a < 0:
        a = 0
    if a > q.ttl_hours:
        return Freshness.EXPIRED
    if a > FRESH_HOURS:
        return Freshness.STALE
    return Freshness.FRESH
