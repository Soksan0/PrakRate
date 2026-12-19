"""Each parser against a saved copy of the bank's real page (scripts and styles removed)."""
from datetime import datetime
from pathlib import Path

import pytest

from pipeline import banks
from pipeline.html import PHNOM_PENH, number, pair

FIXTURES = Path(__file__).parent / "fixtures"


def read(bank_id: str) -> banks.Page:
    bank = next(b for b in banks.BANKS if b.id == bank_id)
    return bank.parse((FIXTURES / f"{bank_id}.html").read_text(encoding="utf-8"))


def rows(page: banks.Page) -> dict[tuple[str, str, str], tuple[str | None, str | None]]:
    return {(r.base, r.quote, r.channel): (r.buy, r.sell) for r in page.rows}


def at(*a: int) -> datetime:
    return datetime(*a, tzinfo=PHNOM_PENH)


@pytest.mark.parametrize("bank_id, published, count, samples", [
    ("canadia", at(2026, 12, 19, 8, 20), 34, {
        ("USD", "KHR", "cash"): ("4070", "4083"),
        ("AUD", "USD", "transfer"): ("0.6298", None),  # blank sell cell stays blank
        ("USD", "CAD", "transfer"): (None, "1.4786"),
    }),
    ("acleda", at(2026, 12, 18, 16, 5), 36, {
        ("USD", "KHR", "cash"): ("4069", "4085"),
        ("USD", "KHR", "transfer"): ("4071", "4083"),
        ("EUR", "KHR", "cash"): ("4240.30", "4502.08"),
    }),
    ("ftb", at(2026, 12, 18, 8, 18), 13, {
        ("USD", "KHR", "cash"): ("4070", "4080"),
        ("AUD", "USD", "transfer"): ("0.63", "0.657"),  # "Buys USD" column swapped for X/USD
        ("USD", "THB", "transfer"): ("33.48", "34.58"),
    }),
    ("kbprasac", at(2026, 12, 18, 16, 30), 20, {
        ("USD", "KHR", "cash"): ("4069", "4085"),
        ("THB", "KHR", "cash"): ("117.60", "120.50"),
        ("SGD", "KHR", "transfer"): ("3093.3556", "3173.0620"),
    }),
    ("sacombank", at(2026, 12, 18, 8, 30), 26, {
        ("USD", "KHR", "cash"): ("4062", "4082"),
        ("AUD", "KHR", "cash"): (None, None),  # N/A: no cash for other notes
        ("USD", "VND", "transfer"): ("25900", "26400"),
    }),
])
def test_parser(bank_id, published, count, samples):
    page = read(bank_id)
    assert page.published_at == published
    assert len(page.rows) == count
    got = rows(page)
    for key, want in samples.items():
        assert got[key] == want, key
    for r in page.rows:
        if r.buy and r.sell:
            assert float(r.buy) <= float(r.sell), r


def test_ftb_only_lists_riel_for_cash():
    cash = [r for r in read("ftb").rows if r.channel == "cash"]
    assert [(r.base, r.quote) for r in cash] == [("USD", "KHR")]


def test_changed_page_is_an_error_not_empty_data():
    for bank in banks.BANKS:
        with pytest.raises(banks.ParseError):
            bank.parse("<html><body><p>We are updating our website.</p></body></html>")


def test_helpers():
    assert number("4,069 KHR") == "4069"
    assert number("N/A") is None and number("-") is None and number("") is None and number("0.00") is None
    assert pair("USD / KHR") == ("USD", "KHR")
    assert pair("USD-THB") == ("USD", "THB")
    assert pair("USD / KHRFTB Buys USD: 4,070") == ("USD", "KHR")
    assert pair("US Dollar") is None
