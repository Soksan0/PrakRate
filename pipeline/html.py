"""Small helpers for reading rate tables out of bank web pages.

Bank pages are plain server-rendered HTML, so a few regular expressions are enough and
keep the pipeline free of parsing libraries. Each parser in banks.py checks what it finds.
"""
from __future__ import annotations

import html as _html
import re
from datetime import datetime, timedelta, timezone

PHNOM_PENH = timezone(timedelta(hours=7))

_TAGS = re.compile(r"<[^>]+>")
_SPACE = re.compile(r"\s+")


def text(fragment: str) -> str:
    """Visible text of an HTML fragment, with entities decoded and spaces collapsed."""
    return _SPACE.sub(" ", _html.unescape(_TAGS.sub(" ", fragment))).strip()


def strip_code(page: str) -> str:
    return re.sub(r"<(script|style)\b.*?</\1>", "", page, flags=re.S | re.I)


def tables(fragment: str) -> list[list[list[str]]]:
    """Every <table> in the fragment as rows of cell texts (th and td alike, empty cells kept)."""
    out = []
    for t in re.findall(r"<table\b.*?</table>", fragment, flags=re.S | re.I):
        rows = []
        for r in re.findall(r"<tr\b.*?</tr>", t, flags=re.S | re.I):
            rows.append([text(c) for c in re.findall(r"<t[dh]\b[^>]*>(.*?)</t[dh]>", r, flags=re.S | re.I)])
        out.append(rows)
    return out


_NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?")


def number(cell: str) -> str | None:
    """'4,069 KHR' -> '4069'. The digits are kept as printed, so no precision is lost.
    Blank, '-' or 'N/A' -> None."""
    m = _NUMBER.search(cell or "")
    if not m:
        return None
    v = m.group(0).replace(",", "")
    return v if float(v) > 0 else None


def pair(cell: str) -> tuple[str, str] | None:
    """'USD / KHR', 'USD-KHR', 'USD/KHR' -> ('USD', 'KHR'). Text after the pair is ignored."""
    m = re.match(r"\s*([A-Z]{3})\s*[/\-]\s*([A-Z]{3})", cell or "")
    return (m.group(1), m.group(2)) if m else None


def local_time(value: str, *formats: str) -> datetime:
    """Parse a time printed on a Phnom Penh page (no zone given) into an aware datetime."""
    v = _SPACE.sub(" ", _html.unescape(value)).strip()
    for f in formats:
        try:
            return datetime.strptime(v, f).replace(tzinfo=PHNOM_PENH)
        except ValueError:
            pass
    raise ValueError(f"unrecognised time {v!r}")
