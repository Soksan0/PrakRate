import json
from datetime import datetime, timezone

from core.compare import compare
from core.models import SUPPORTED_PAIRS, TxnType
from pipeline.export import run

NOW = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)


def test_export_offline(tmp_path):
    run(":memory:", str(tmp_path), offline=True, now=NOW)
    for f in ("meta", "providers", "quotes", "history", "reference"):
        assert (tmp_path / f"{f}.json").exists()
    quotes = json.loads((tmp_path / "quotes.json").read_text())
    assert all(q["source"] and q["verification"] for q in quotes)  # 100% source attribution
    meta = json.loads((tmp_path / "meta.json").read_text())
    names = {r["adapter"]: r for r in meta["adapter_runs"]}
    assert not names["scrape:aba"]["ok"]  # stub disabled, logged, did not crash export


def test_history_retained_and_buy_below_sell():
    from core.storage import Store
    from core.adapters.seed import seed
    s = Store(); seed(s, NOW)
    assert len(s.all_quotes()) > len(s.latest_quotes()) * 30  # history kept, not overwritten
    assert all(q.buy < q.sell for q in s.all_quotes())


def test_every_supported_pair_both_directions_has_a_ranking():
    from core.storage import Store
    from core.adapters.seed import seed
    s = Store(); seed(s, NOW)
    qs = s.latest_quotes()
    for b, q in SUPPORTED_PAIRS:
        for have, want in ((b, q), (q, b)):
            res = compare(qs, have, want, 1000, TxnType.CASH, NOW)
            ranked = [r for r in res if r.rankable]
            assert ranked, (have, want)
            assert all(r.freshness.value != "expired" for r in ranked)
            assert [r.payout for r in ranked] == sorted((r.payout for r in ranked), reverse=True)
