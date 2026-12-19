"""Mid-market reference rates from Frankfurter (ECB data). Reference only: it is not a
provider quote and does not cover KHR or VND."""
from __future__ import annotations

import httpx


def fetch_usd_mid(timeout: float = 10.0) -> tuple[str, dict[str, float]]:
    """Return (date, {'THB': per USD, 'SGD': ..., 'EUR': ...}). Raises on failure."""
    r = httpx.get("https://api.frankfurter.dev/v1/latest",
                  params={"base": "USD", "symbols": "THB,SGD,EUR"}, timeout=timeout)
    r.raise_for_status()
    j = r.json()
    return j["date"], {k: float(v) for k, v in j["rates"].items()}
