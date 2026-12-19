"""National Bank of Cambodia official rates, read through the Frankfurter API.

Frankfurter republishes NBC's daily official rate (provider key "NBC"). It is a reference
line for the comparison, never a rate anyone can change money at.
"""
from __future__ import annotations

from datetime import date, timedelta

import httpx

API = "https://api.frankfurter.dev/v2/rates"
NBC_PAGE = "https://www.nbc.gov.kh/english/economic_research/exchange_rate.php"


def reference(client: httpx.Client, currencies: list[str], today: date, days: int = 365) -> dict:
    """{source, source_url, latest_day, latest, history} with every rate as units per 1 USD."""
    quotes = [c for c in currencies if c != "USD"]
    r = client.get(API, params={
        "base": "USD", "providers": "NBC", "quotes": ",".join(quotes),
        "from": (today - timedelta(days=days)).isoformat(),
    })
    r.raise_for_status()
    history: dict[str, dict[str, float]] = {}
    for item in r.json():
        if item.get("base") == "USD" and item.get("quote") in quotes and item.get("rate"):
            history.setdefault(item["date"], {"USD": 1.0})[item["quote"]] = float(item["rate"])
    if not history:
        raise ValueError("Frankfurter returned no NBC rates")
    days_sorted = sorted(history)
    return {
        "source": "National Bank of Cambodia official rate, via the Frankfurter API",
        "source_url": NBC_PAGE,
        "latest_day": days_sorted[-1],
        "latest": history[days_sorted[-1]],
        "history": {d: history[d] for d in days_sorted},
    }
