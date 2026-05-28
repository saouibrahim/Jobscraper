from collections.abc import Iterable
from typing import Any
from urllib.parse import urljoin

from scrapling.fetchers import DynamicFetcher, Fetcher, StealthyFetcher

from .models import FetchMode, RawJobListing, ScrapeRequest, SourceConfig


class ScraplingJobRunner:
    """Small synchronous runner used by previews and reusable from queue workers."""

    def scrape_preview(self, request: ScrapeRequest) -> list[RawJobListing]:
        page = self._fetch(request.source)
        cards = list(self._select_listing_cards(page, request.source))[: request.limit]

        if not cards:
            return [
                RawJobListing(
                    source_type=request.source.source_type,
                    source_url=str(request.source.url),
                    title=self._first_text(page, "title", "h1", "h2"),
                    description=self._first_text(page, "meta[name='description']::attr(content)", "body"),
                    raw={"extractor": "page_fallback"},
                )
            ]

        return [self._extract_card(card, request.source) for card in cards]

    def _fetch(self, source: SourceConfig) -> Any:
        url = str(source.url)
        if source.fetch_mode == FetchMode.DYNAMIC:
            return DynamicFetcher.fetch(url, headless=True, network_idle=True)
        if source.fetch_mode == FetchMode.STEALTH:
            return StealthyFetcher.fetch(url, headless=True, network_idle=True)
        return Fetcher.fetch(url)

    def _select_listing_cards(self, page: Any, source: SourceConfig) -> Iterable[Any]:
        selectors = [
            source.listing_selector,
            "[data-job-id]",
            "[data-testid*='job']",
            ".job",
            ".job-card",
            "article",
            "li",
        ]

        for selector in selectors:
            if not selector:
                continue
            matches = page.css(selector)
            if matches:
                return matches
        return []

    def _extract_card(self, card: Any, source: SourceConfig) -> RawJobListing:
        title = self._first_text(card, source.title_selector, "h1", "h2", "h3", "a")
        company = self._first_text(card, source.company_selector, "[data-company]", ".company")
        location = self._first_text(card, source.location_selector, "[data-location]", ".location")
        description = self._first_text(card, source.description_selector, "p", ".description")
        href = self._first_text(card, source.link_selector, "a::attr(href)")
        apply_url = urljoin(str(source.url), href) if href else None

        return RawJobListing(
            source_type=source.source_type,
            source_url=str(source.url),
            title=title,
            company=company,
            location=location,
            description=description,
            apply_url=apply_url,
            raw={"extractor": "generic_card"},
        )

    def _first_text(self, node: Any, *selectors: str | None) -> str | None:
        for selector in selectors:
            if not selector:
                continue
            try:
                value = node.css(selector).get()
            except Exception:
                continue
            if value:
                return str(value)
        return None
