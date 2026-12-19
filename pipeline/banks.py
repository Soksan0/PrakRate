"""One parser per bank rate page.

Each parser takes the page HTML and returns when the bank says it set the rates and the
rows it lists. A parser raises ParseError when the page no longer looks the way it expects,
so a redesign of a bank's site shows up as a failed source instead of wrong numbers.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Callable

from .html import local_time, number, pair, strip_code, tables, text


class ParseError(ValueError):
    pass


@dataclass
class Row:
    base: str
    quote: str
    channel: str  # "cash" or "transfer"
    buy: str | None  # what the bank pays for 1 base, in quote
    sell: str | None  # what 1 base costs at the bank, in quote


@dataclass
class Page:
    published_at: datetime
    rows: list[Row] = field(default_factory=list)


def _need(cond: object, what: str) -> None:
    if not cond:
        raise ParseError(what)


def _segment(page: str, start: str, stop: str) -> str:
    i = page.find(start)
    _need(i >= 0, f"section {start!r} not found")
    j = page.find(stop, i + len(start))
    return page[i: j if j > 0 else None]


def _buy_sell_rows(rows: list[list[str]], channel: str) -> list[Row]:
    """Rows shaped [pair, buy, sell, ...] with a header row first."""
    out = []
    for cells in rows:
        p = pair(cells[0]) if cells else None
        if p and len(cells) >= 3:
            out.append(Row(*p, channel, number(cells[1]), number(cells[2])))
    return out


# --- Canadia Bank -------------------------------------------------------------------------
# One small table per pair: pair | cash buy | cash sell | transfer buy | transfer sell.

def canadia(page: str) -> Page:
    when = re.search(r'class="time-text">([^<]+)<', page)
    _need(when, "update time not found")
    out = Page(local_time(when.group(1), "%m/%d/%y %I:%M %p"))
    for t in tables(page):
        for cells in t:
            p = pair(cells[0]) if cells else None
            if p and len(cells) == 5:
                out.rows.append(Row(*p, "cash", number(cells[1]), number(cells[2])))
                out.rows.append(Row(*p, "transfer", number(cells[3]), number(cells[4])))
    return out


# --- ACLEDA Bank --------------------------------------------------------------------------
# Tabs: tab-content-1 "Notes" (cash), tab-content-2 "Telegraphic transfer". The others are
# app-only, overseas tax and outward transfer rates, which a person at the counter can't use.

def acleda(page: str) -> Page:
    out: Page | None = None
    for tab, channel in (("tab-content-1", "cash"), ("tab-content-2", "transfer")):
        seg = _segment(page, f'<div id="{tab}"', '<div id="tab-content-')
        when = re.search(r"as of (.*?)</p>", seg, flags=re.S)
        _need(when, f"{tab}: date not found")
        t = tables(seg)
        _need(t and t[0] and t[0][0][1:] == ["Buy", "Sell"], f"{tab}: columns are not Buy, Sell")
        if out is None:
            out = Page(local_time(when.group(1), "%B %d, %Y %I:%M %p"))
        out.rows += _buy_sell_rows(t[0], channel)
    assert out is not None
    return out


# --- Foreign Trade Bank -------------------------------------------------------------------
# One table: pair | FTB buys USD | FTB sells USD. The columns are named from the US dollar's
# side, so for a pair like AUD/USD the bank buying USD means it is selling AUD: swap them.
# USD/KHR is for cash and accounts; the bank says other currencies are for transfers only.

def ftb(page: str) -> Page:
    page = strip_code(page)
    when = re.search(r"Last updated:\s*([A-Z][a-z]+ \d{1,2}, \d{4} \d{1,2}:\d{2} [AP]M)", text(page))
    _need(when, "update time not found")
    t = [x for x in tables(page) if any("Buys USD" in " ".join(r) for r in x)]
    _need(t, "rate table not found")
    head = next(r for r in t[0] if "Buys USD" in " ".join(r))
    _need("Buys USD" in head[1] and "Sells USD" in head[2], "columns are not Buys USD, Sells USD")
    out = Page(local_time(when.group(1), "%B %d, %Y %I:%M %p"))
    for cells in t[0]:
        p = pair(cells[0]) if cells else None
        if not p or len(cells) < 3:
            continue
        buys_usd, sells_usd = number(cells[-2]), number(cells[-1])
        buy, sell = (buys_usd, sells_usd) if p[0] == "USD" else (sells_usd, buys_usd)
        channels = ("cash", "transfer") if p == ("USD", "KHR") else ("transfer",)
        out.rows += [Row(*p, c, buy, sell) for c in channels]
    return out


# --- KB Prasac Bank -----------------------------------------------------------------------
# Two tab panes: "note-tab-pane" (cash) and "telegraphic-tab-pane" (transfer).

def kbprasac(page: str) -> Page:
    when = re.search(r"Updated Date:\s*</strong>\s*([^<]+)<", page)
    _need(when, "update time not found")
    out = Page(local_time(when.group(1), "%d %B %Y at %I:%M %p"))
    for pane, channel in (("note-tab-pane", "cash"), ("telegraphic-tab-pane", "transfer")):
        seg = _segment(page, f'id="{pane}"', 'class="tab-pane')
        t = tables(seg)
        _need(t and t[0] and t[0][0][1:] == ["Buy", "Sell"], f"{pane}: columns are not Buy, Sell")
        out.rows += _buy_sell_rows(t[0], channel)
    return out


# --- Sacombank Cambodia -------------------------------------------------------------------
# The page can hold several rate sets for the day; the latest is the block marked
# "last-item". Two tables: currency against riel (code in the second cell) and cross rates
# (pair in the second cell). Columns: bid cash | bid transfer | offer cash | offer transfer.

def sacombank(page: str) -> Page:
    when = re.search(r"valid from\s+(\d{1,2}),\s*([A-Za-z]+),\s*(\d{4})\s+Time\s+(\d{1,2}:\d{2})\s*:?\s*([ap]m)", page)
    _need(when, "validity time not found")
    d, month, y, hm, ampm = when.groups()
    out = Page(local_time(f"{d} {month} {y} {hm} {ampm}", "%d %B %Y %I:%M %p"))
    last = re.search(r'<div class="time-\d+ last-item"', page)
    _need(last, "latest rate set not found")
    block = _segment(page[last.start():], last.group(0), '<div class="time-')
    t = tables(block)
    _need(len(t) >= 2, "rate tables not found")
    for rows in t[:2]:
        _need(len(rows) > 1 and rows[1][2:6] == ["In Cash", "In Transfer", "In Cash", "In Transfer"],
              "columns are not cash and transfer bid and offer")
        for cells in rows[2:]:
            if len(cells) < 6:
                continue
            p = pair(cells[1]) or ((cells[1], "KHR") if re.fullmatch(r"[A-Z]{3}", cells[1]) else None)
            if p:
                out.rows.append(Row(*p, "cash", number(cells[2]), number(cells[4])))
                out.rows.append(Row(*p, "transfer", number(cells[3]), number(cells[5])))
    return out


@dataclass(frozen=True)
class Bank:
    id: str
    name: str
    url: str
    parse: Callable[[str], Page]


BANKS = [
    Bank("canadia", "Canadia Bank", "https://www.canadiabank.com.kh/exchange-rates", canadia),
    Bank("acleda", "ACLEDA Bank", "https://www.acledabank.com.kh/kh/eng/ps_cmforeignexchange", acleda),
    Bank("ftb", "Foreign Trade Bank (FTB)", "https://ftb.com.kh/products/foreign-exchange", ftb),
    Bank("kbprasac", "KB Prasac Bank", "https://www.kbprasacbank.com.kh/en/personal/service/foreign-exchange/", kbprasac),
    Bank("sacombank", "Sacombank Cambodia", "https://www.sacombank.com.kh/en/product/currency-exchange-rates", sacombank),
]
