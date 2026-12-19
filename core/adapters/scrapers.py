"""Scraper adapter stubs for prospective sources.

NONE of these are enabled. Before enabling one you must (1) confirm the provider's
terms permit collection and republication, (2) confirm the page publishes a parseable
rate table, (3) get written permission where terms are unclear. Each stub documents
what to verify; `fetch` raises NotImplementedError so it can never silently ship
unreviewed data.
"""
from __future__ import annotations

from datetime import datetime

from ..models import Quote
from .base import Adapter


class _Stub(Adapter):
    enabled = False
    url = ""
    notes = ""

    def fetch(self, now: datetime) -> list[Quote]:
        raise NotImplementedError(f"{self.name}: not implemented; review terms of use for {self.url} first. {self.notes}")


class ABAStub(_Stub):
    name, url = "scrape:aba", "https://www.ababank.com"
    notes = "Check whether an exchange-rate page/API is public and its terms."

class CanadiaStub(_Stub):
    name, url = "scrape:canadia", "https://www.canadiabank.com.kh"

class WingStub(_Stub):
    name, url = "scrape:wing", "https://www.wingbank.com.kh"

class AcledaStub(_Stub):
    name, url = "scrape:acleda", "https://www.acledabank.com.kh"

class KBPrasacStub(_Stub):
    name, url = "scrape:kbprasac", "https://www.kbprasacbank.com.kh"

class FTBStub(_Stub):
    name, url = "scrape:ftb", "https://ftb.com.kh"

class CIMBStub(_Stub):
    name, url = "scrape:cimb", "https://www.cimbbank.com.kh"

ALL_STUBS = [ABAStub, CanadiaStub, WingStub, AcledaStub, KBPrasacStub, FTBStub, CIMBStub]
