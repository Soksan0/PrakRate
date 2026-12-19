"""The whole build, offline: bank pages come from the fixtures and the NBC API is mocked."""
import json
from datetime import datetime, timezone
from pathlib import Path

import httpx
import pytest

from pipeline import banks
from pipeline.build import build

FIXTURES = Path(__file__).parent / "fixtures"
NOW = datetime(2026, 12, 19, 9, 0, tzinfo=timezone.utc)
NBC = {"KHR": 4073.0, "THB": 33.942, "VND": 25943.0, "EUR": 0.93129, "AUD": 1.5552, "GBP": 0.77952,
       "JPY": 161.34, "CNY": 6.677, "SGD": 1.2978, "CAD": 1.4395, "HKD": 7.7952, "KRW": 1342.01,
       "LAK": 22379.0, "MYR": 4.1689, "TWD": 32.98, "IDR": 18347.0}


def nbc_api(fail: bool = False) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        if fail:
            return httpx.Response(503)
        days = ["2026-12-17", "2026-12-18"]
        return httpx.Response(200, json=[{"date": d, "base": "USD", "quote": q, "rate": v}
                                         for d in days for q, v in NBC.items()])
    return httpx.Client(transport=httpx.MockTransport(handler))


def pages(overrides: dict[str, str] | None = None):
    by_url = {b.url: (FIXTURES / f"{b.id}.html").read_text(encoding="utf-8") for b in banks.BANKS}
    for bank_id, html in (overrides or {}).items():
        by_url[next(b.url for b in banks.BANKS if b.id == bank_id)] = html

    def get(url: str) -> str:
        if url not in by_url:
            raise httpx.ConnectError(f"offline: {url}")
        return by_url[url]
    return get


def load(out: Path, name: str):
    return json.loads((out / f"{name}.json").read_text(encoding="utf-8"))


def test_build_writes_every_file(tmp_path):
    meta = build(str(tmp_path), now=NOW, get=pages(), client=nbc_api())
    for name in ("meta", "providers", "rates", "reference", "history", "changers"):
        assert (tmp_path / f"{name}.json").exists()
    assert all(s["ok"] for s in meta["sources"]), meta["sources"]
    assert meta["rejected"] == []
    rates = load(tmp_path, "rates")
    # NZD and CHF are not offered on the site, and rows with neither buy nor sell are dropped
    assert {r["provider"] for r in rates} == {b.id for b in banks.BANKS}
    assert not any("NZD" in (r["base"], r["quote"]) or "CHF" in (r["base"], r["quote"]) for r in rates)
    assert all(r["buy"] or r["sell"] for r in rates)
    ref = load(tmp_path, "reference")
    assert ref["latest_day"] == "2026-12-18" and ref["latest"]["KHR"] == 4073.0 and ref["latest"]["USD"] == 1.0
    provider_ids = {p["id"] for p in load(tmp_path, "providers")}
    assert {r["provider"] for r in rates} <= provider_ids


def test_history_grows_only_when_the_bank_publishes_again(tmp_path):
    first, second = tmp_path / "a", tmp_path / "b"
    build(str(first), now=NOW, get=pages(), client=nbc_api())
    build(str(second), previous=str(first), now=NOW, get=pages(), client=nbc_api())
    h1, h2 = load(first, "history")["rates"], load(second, "history")["rates"]
    assert h1 == h2  # same pages, same timestamps: nothing appended

    newer = (FIXTURES / "canadia.html").read_text(encoding="utf-8").replace("12/19/26 8:20 am", "12/19/26 3:00 pm")
    newer = newer.replace('<span id="lblKH_Buy">4070</span>', '<span id="lblKH_Buy">4071</span>', 1)
    third = tmp_path / "c"
    build(str(third), previous=str(second), now=NOW, get=pages({"canadia": newer}), client=nbc_api())
    points = load(third, "history")["rates"]["canadia|USD/KHR|cash"]
    assert [p[1] for p in points] == ["4070", "4071"]
    assert points[-1][0] == "2026-12-19T15:00:00+07:00"


def test_failed_bank_keeps_last_rates_and_says_so(tmp_path):
    first, second = tmp_path / "a", tmp_path / "b"
    build(str(first), now=NOW, get=pages(), client=nbc_api())
    broken = "<html><body>Under maintenance</body></html>"
    meta = build(str(second), previous=str(first), now=NOW, get=pages({"acleda": broken}), client=nbc_api())
    src = next(s for s in meta["sources"] if s["id"] == "acleda")
    assert not src["ok"] and src["count"] == 36 and "rates read before" in src["note"]
    kept = [r for r in load(second, "rates") if r["provider"] == "acleda"]
    assert len(kept) == 36 and kept[0]["published_at"] == "2026-12-18T16:05:00+07:00"


def test_official_rate_outage_keeps_last_reference(tmp_path):
    first, second = tmp_path / "a", tmp_path / "b"
    build(str(first), now=NOW, get=pages(), client=nbc_api())
    meta = build(str(second), previous=str(first), now=NOW, get=pages(), client=nbc_api(fail=True))
    assert not meta["sources"][0]["ok"]
    assert load(second, "reference") == load(first, "reference")


def test_swapped_columns_are_set_aside(tmp_path):
    page = (FIXTURES / "kbprasac.html").read_text(encoding="utf-8")
    page = page.replace("117.60", "125.60", 1)  # cash THB/KHR buy above its sell of 120.50
    meta = build(str(tmp_path), now=NOW, get=pages({"kbprasac": page}), client=nbc_api())
    assert {(r["provider"], r["pair"], r["channel"]) for r in meta["rejected"]} == {("kbprasac", "THB/KHR", "cash")}
    assert not any(r["provider"] == "kbprasac" and r["base"] == "THB" and r["quote"] == "KHR" and r["channel"] == "cash"
                   for r in load(tmp_path, "rates"))


def test_rate_far_from_official_is_set_aside(tmp_path):
    page = (FIXTURES / "sacombank.html").read_text(encoding="utf-8").replace("0.6350", "0.9350", 1)
    meta = build(str(tmp_path), now=NOW, get=pages({"sacombank": page}), client=nbc_api())
    assert [(r["pair"], r["channel"]) for r in meta["rejected"]] == [("AUD/USD", "transfer")]


def test_nothing_is_written_when_every_bank_fails(tmp_path):
    with pytest.raises(SystemExit):
        build(str(tmp_path), now=NOW, get=pages({b.id: "<html></html>" for b in banks.BANKS}), client=nbc_api())
    assert not (tmp_path / "rates.json").exists()
