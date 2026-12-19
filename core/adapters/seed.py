"""Deterministic DEMO data generator. Every quote it produces is labelled
Verification.DEMO (or an explicit demo scenario) and must never be presented as real.
Branch coordinates are approximate neighbourhood centres, not surveyed addresses."""
from __future__ import annotations

import random
from datetime import datetime, timedelta

from ..models import Branch, Provider, Quote, TxnType, Verification
from ..storage import Store

# Today's mid-market anchors (KHR from an NBC-style seed; others refreshed from Frankfurter when reachable).
ANCHOR = {"USDKHR": 4015.0, "USDTHB": 34.2, "USDVND": 26300.0, "USDSGD": 1.3017, "EURUSD": 1 / 0.93423}
SIGMA = {"USDKHR": 0.0004, "USDTHB": 0.0025, "USDVND": 0.0012, "USDSGD": 0.0020, "EURUSD": 0.0030}
HISTORY_DAYS = 60

AREAS = {
    "central": ("Central Market (Phsar Thmei)", 11.5697, 104.9211),
    "riverside": ("Riverside, Sisowath Quay", 11.5640, 104.9300),
    "aeon": ("Chamkarmon, Sihanouk Blvd", 11.5470, 104.9320),
    "russian": ("Russian Market (Toul Tom Poung)", 11.5400, 104.9140),
    "olympic": ("Olympic Stadium area", 11.5560, 104.9140),
    "bkk": ("Boeung Keng Kang", 11.5500, 104.9250),
    "sensok": ("Sen Sok", 11.5990, 104.8800),
    "monivong": ("Monivong Blvd", 11.5600, 104.9190),
}

BANK_PAIRS = [("USD", "KHR"), ("EUR", "KHR"), ("THB", "KHR"), ("USD", "THB"), ("USD", "SGD"), ("EUR", "USD")]
CHANGER_PAIRS = [("USD", "KHR"), ("EUR", "KHR"), ("THB", "KHR"), ("VND", "KHR"), ("SGD", "KHR"),
                 ("USD", "THB"), ("USD", "VND"), ("USD", "SGD"), ("EUR", "USD")]
ALL_PAIRS = CHANGER_PAIRS

# id, name, kind, website, areas, half-spread% cash, transfer (None = cash only), pairs, age_hours, special
PROFILES = [
    ("lyhour", "Ly Hour Exchange", "money_changer", "", ["central", "olympic"], 0.17, None, CHANGER_PAIRS, 1.5, None),
    ("emc", "EMC Currency Exchange", "money_changer", "", ["bkk", "riverside"], 0.21, None, CHANGER_PAIRS, 3.0, None),
    ("wing", "Wing Bank", "bank", "https://www.wingbank.com.kh", ["monivong", "aeon"], 0.40, 0.30, BANK_PAIRS, 0.8, None),
    ("canadia", "Canadia Bank", "bank", "https://www.canadiabank.com.kh", ["riverside", "bkk", "sensok"], 0.45, 0.35, BANK_PAIRS, 2.2, None),
    ("aba", "ABA Bank", "bank", "https://www.ababank.com", ["central", "aeon", "sensok"], 0.38, 0.25, BANK_PAIRS, 0.5, None),
    ("acleda", "ACLEDA Bank", "bank", "https://www.acledabank.com.kh", ["monivong", "olympic"], 0.42, 0.30, BANK_PAIRS, 9.0, None),
    ("kbprasac", "KB Prasac Bank", "bank", "https://www.kbprasacbank.com.kh", ["bkk"], 0.50, 0.40, BANK_PAIRS[:4], 4.0, "indicative"),
    ("demo_central", "Demo Changer – Central Market", "money_changer", "", ["central"], 0.14, None, CHANGER_PAIRS[:7], 5.0, None),
    ("demo_riverside", "Demo Changer – Riverside", "money_changer", "", ["riverside"], 0.26, None, CHANGER_PAIRS, 4.5, "community"),
    ("demo_russian", "Demo Changer – Russian Market", "money_changer", "", ["russian"], 0.19, None, CHANGER_PAIRS[:6], 30.0, None),
]


def pair_mid(day: dict[str, float], base: str, quote: str) -> float:
    """Value of 1 `base` expressed in `quote`, derived through USD (reference use only)."""
    per_usd = {"USD": 1.0, "KHR": 1 / day["USDKHR"], "THB": 1 / day["USDTHB"], "VND": 1 / day["USDVND"],
               "SGD": 1 / day["USDSGD"], "EUR": day["EURUSD"]}
    return per_usd[base] / per_usd[quote]


def daily_mids(rng: random.Random, anchor: dict[str, float]) -> list[dict[str, float]]:
    """Index 0 = today, i = i days ago, random-walking backwards from the anchor."""
    series = [dict(anchor)]
    for _ in range(HISTORY_DAYS):
        prev = series[-1]
        series.append({k: v * (1 + rng.gauss(0, SIGMA[k])) for k, v in prev.items()})
    return series


def seed(store: Store, now: datetime, anchor: dict[str, float] | None = None, seed_value: int = 42) -> None:
    rng = random.Random(seed_value)
    mids = daily_mids(rng, anchor or ANCHOR)
    nine = now.replace(hour=9, minute=0, second=0, microsecond=0)

    for pid, name, kind, site, areas, hs_cash, hs_tr, pairs, age, special in PROFILES:
        cur = sorted({c for p in pairs for c in p})
        txns = ["cash"] + (["transfer"] if hs_tr else [])
        store.upsert_provider(Provider(
            id=pid, name=name, kind=kind, website=site, currencies=cur, txn_types=txns,
            description=("DEMO listing for prototype testing: rates are simulated, "
                         "not provider-confirmed, and licensing is not verified.")))
        for a in areas:
            aname, lat, lng = AREAS[a]
            store.upsert_branch(Branch(
                id=f"{pid}_{a}", provider_id=pid, name=f"{name} – {aname.split(' (')[0]}", area=aname,
                address=f"{aname}, Phnom Penh (approximate demo location)",
                lat=round(lat + rng.uniform(-0.0008, 0.0008), 5), lng=round(lng + rng.uniform(-0.0008, 0.0008), 5),
                hours="Mon–Sat 08:00–17:00 (demo)", verified=False))

        edge = rng.uniform(-0.03, 0.03)  # persistent provider quirk, in %
        for base, quote in pairs:
            for txn in txns:
                hs = hs_cash if txn == "cash" else hs_tr
                for d in range(HISTORY_DAYS, 0, -1):
                    store.add_quote(_make(pid, base, quote, txn, pair_mid(mids[d], base, quote), hs, edge,
                                          rng.gauss(0, 0.0004), nine - timedelta(days=d),
                                          Verification.DEMO, special, kind))
                ver = {"indicative": Verification.INDICATIVE, "community": Verification.COMMUNITY}.get(special, Verification.DEMO)
                store.add_quote(_make(pid, base, quote, txn, pair_mid(mids[0], base, quote), hs, edge,
                                      rng.gauss(0, 0.0004), now - timedelta(hours=age), ver, special, kind))

    # Reference series: NBC-style (KHR pairs only) and mid-market (all pairs)
    for base, quote in ALL_PAIRS:
        for d in range(HISTORY_DAYS, -1, -1):
            day = (now - timedelta(days=d)).date().isoformat()
            mid = pair_mid(mids[d], base, quote)
            store.set_reference("mid", base, quote, day, mid, "seed+frankfurter")
            if quote == "KHR":
                store.set_reference("nbc", base, quote, day, round(mid * 1.0008, 4 if base == "VND" else 2), "seed:nbc-style")
    store.commit()


def _make(pid, base, quote, txn, mid, hs_pct, edge_pct, noise, when, ver, special, kind) -> Quote:
    half = (hs_pct + edge_pct) / 100
    buy, sell = mid * (1 - half + noise), mid * (1 + half + noise)
    nd = 0 if buy >= 1000 else 2 if buy >= 10 else 4 if buy >= 0.1 else 6
    fee_pct = fee_flat = 0.0
    min_amt = None
    cond = ""
    if txn == "transfer":
        if base == "USD":
            fee_flat, min_amt = 1.0, 50.0
            cond = "Bank transfer / in-app; USD 1 fee, minimum USD 50 (demo)."
        else:
            fee_pct = 0.1
            cond = "In-app transfer; 0.1% fee (demo)."
    elif kind == "money_changer" and (base, quote) == ("USD", "KHR"):
        cond = "Best rate for clean notes of 50–100 USD; small notes may be lower (demo)."
    if special == "indicative":
        cond = "Indicative board rate, not confirmed (demo)."
    if special == "community":
        cond = "Community-reported rate, not provider-confirmed (demo)."
    ttl = 12.0 if special == "community" else 24.0
    return Quote(pid, None, base, quote, round(buy, nd), round(sell, nd), TxnType(txn), when,
                 "seed", ver, fee_pct, fee_flat, min_amt, None, cond, ttl)
