import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from core.compare import compare, payout
from core.freshness import classify
from core.models import Freshness, Quote, TxnType, Verification

NOW = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
VECTORS = json.loads((Path(__file__).parent / "vectors.json").read_text())


def mk(base="USD", quote="KHR", buy=4000, sell=4040, txn=TxnType.CASH, age=1.0, ver=Verification.DEMO,
       pid="p", ttl=24.0, **kw) -> Quote:
    return Quote(pid, None, base, quote, buy, sell, txn, NOW - timedelta(hours=age), "test", ver, ttl_hours=ttl, **kw)


@pytest.mark.parametrize("v", VECTORS, ids=[v["name"] for v in VECTORS])
def test_vectors(v):
    out, reason = payout(mk(**v["quote"]), v["have"], v["want"], v["amount"])
    assert out == v["expect"]
    assert reason == v.get("reason", "")


def test_ranking_orders_by_payout_desc_both_directions():
    qs = [mk(buy=3990, sell=4050, pid="a"), mk(buy=4010, sell=4030, pid="b"), mk(buy=4000, sell=4040, pid="c")]
    sell_usd = compare(qs, "USD", "KHR", 100, None, NOW)
    assert [r.quote.provider_id for r in sell_usd] == ["b", "c", "a"]
    buy_usd = compare(qs, "KHR", "USD", 400000, None, NOW)  # lowest sell rate wins
    assert [r.quote.provider_id for r in buy_usd] == ["b", "c", "a"]


def test_expired_never_ranked_even_if_best():
    qs = [mk(buy=4100, pid="old", age=30), mk(buy=4000, pid="ok")]
    res = compare(qs, "USD", "KHR", 100, None, NOW)
    ranked = [r for r in res if r.rankable]
    assert [r.quote.provider_id for r in ranked] == ["ok"]
    assert res[-1].quote.provider_id == "old" and res[-1].reason == "expired"


def test_indicative_never_ranked():
    qs = [mk(buy=4100, pid="ind", ver=Verification.INDICATIVE), mk(pid="ok")]
    res = compare(qs, "USD", "KHR", 100, None, NOW)
    assert [r.quote.provider_id for r in res if r.rankable] == ["ok"]


def test_cash_vs_transfer_filter():
    qs = [mk(pid="cash"), mk(pid="tr", txn=TxnType.TRANSFER, buy=4100)]
    assert [r.quote.provider_id for r in compare(qs, "USD", "KHR", 100, TxnType.CASH, NOW)] == ["cash"]
    assert [r.quote.provider_id for r in compare(qs, "USD", "KHR", 100, TxnType.TRANSFER, NOW)] == ["tr"]


def test_fee_can_change_the_winner():
    qs = [mk(buy=4010, pid="fee", fee_pct=1.0), mk(buy=4000, pid="nofee")]
    res = compare(qs, "USD", "KHR", 100, None, NOW)
    assert res[0].quote.provider_id == "nofee"


def test_min_amount_excludes_from_ranking():
    qs = [mk(buy=4100, pid="min", min_amount=500), mk(pid="ok")]
    res = compare(qs, "USD", "KHR", 100, None, NOW)
    assert [r.quote.provider_id for r in res if r.rankable] == ["ok"]


def test_other_pairs_ignored():
    qs = [mk(base="THB", quote="KHR", buy=117, sell=118)]
    assert compare(qs, "USD", "KHR", 100, None, NOW) == []


def test_freshness_boundaries():
    assert classify(mk(age=5.9), NOW) is Freshness.FRESH
    assert classify(mk(age=7), NOW) is Freshness.STALE
    assert classify(mk(age=24.5), NOW) is Freshness.EXPIRED
    assert classify(mk(age=13, ttl=12), NOW) is Freshness.EXPIRED
