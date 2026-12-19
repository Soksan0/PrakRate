from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime

from ..models import Quote


class Adapter(ABC):
    """A rate source. `fetch` must never raise past the pipeline: failures are logged
    per adapter so one broken source cannot take the site down."""
    name: str = "adapter"
    enabled: bool = True

    @abstractmethod
    def fetch(self, now: datetime) -> list[Quote]: ...
