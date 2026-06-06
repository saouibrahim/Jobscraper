from typing import Any

from .models import FetchMode, SourceConfig


class LayeredScraplingFetcher:
    """Conservative Scrapling fetcher: static first, dynamic only when needed."""

    def fetch(self, source: SourceConfig) -> Any:
        from scrapling.fetchers import DynamicFetcher, Fetcher, StealthyFetcher

        if source.fetch_mode == FetchMode.STEALTH:
            return StealthyFetcher.fetch(str(source.url), headless=True, network_idle=True)
        if source.fetch_mode == FetchMode.DYNAMIC:
            return self._dynamic_after_static(source)
        return self._static_fetch(Fetcher, str(source.url))

    def _dynamic_after_static(self, source: SourceConfig) -> Any:
        from scrapling.fetchers import DynamicFetcher, Fetcher

        page = self._static_fetch(Fetcher, str(source.url))
        if self._looks_complete(page):
            return page
        return DynamicFetcher.fetch(str(source.url), headless=True, network_idle=True)

    def _static_fetch(self, fetcher: Any, url: str) -> Any:
        fetch = getattr(fetcher, "fetch", None)
        if callable(fetch):
            return fetch(url)
        return fetcher.get(url)

    def _looks_complete(self, page: Any) -> bool:
        try:
            body = page.css("body").get() or ""
        except Exception:
            return False
        text = str(body).strip()
        return len(text) >= 600 and "enable javascript" not in text.lower()
