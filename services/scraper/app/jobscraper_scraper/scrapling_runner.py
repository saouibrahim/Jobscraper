from collections.abc import Iterable
from html import unescape
import re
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
            "[data-qa='opening']",
            "[data-testid*='posting']",
            "[data-job-id]",
            "[data-job]",
            "[data-testid*='job']",
            "[class*='job-card']",
            "[class*='job_card']",
            "[class*='jobCard']",
            "[class*='posting']",
            "[class*='position']",
            ".job",
            ".job-card",
            ".opening",
            ".posting",
            ".jobsearch-ResultsList > li",
            ".ais-Hits-item",
            "[class*='vacancy']",
            "[class*='opening']",
            "[class*='career']",
            "a[href*='/jobs/']",
            "a[href*='/careers/']",
            "a[href*='/positions/']",
            "article",
            "li",
        ]

        for selector in selectors:
            if not selector:
                continue
            matches = page.css(selector)
            if matches:
                items = list(matches)
                job_like = [item for item in items if self._looks_like_job_card(item)]
                if job_like:
                    return job_like
                if selector not in {"article", "li"}:
                    return items
        return []

    def _extract_card(self, card: Any, source: SourceConfig) -> RawJobListing:
        title = self._first_text(card, source.title_selector, "h1", "h2", "h3", "a")
        company = self._first_text(
            card,
            source.company_selector,
            "[data-company]",
            "[class*='company']",
            ".company",
        ) or source.metadata.get("source_name")
        location = self._first_text(
            card,
            source.location_selector,
            "[data-location]",
            "[class*='location']",
            ".location",
        )
        description = self._first_text(
            card,
            source.description_selector,
            "[class*='description']",
            "[class*='summary']",
            "p",
            ".description",
        )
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

    def _looks_like_job_card(self, node: Any) -> bool:
        title = self._first_text(node, "h1", "h2", "h3", "a")
        href = self._first_text(node, "a::attr(href)")
        text = f"{title or ''} {href or ''}".lower()
        if not text.strip():
            return False
        markers = [
            "job",
            "career",
            "opening",
            "position",
            "role",
            "vacanc",
            "greenhouse",
            "lever",
            "workable",
            "ashby",
            "boards",
            "apply",
        ]
        return any(marker in text for marker in markers)

    def _first_text(self, node: Any, *selectors: str | None) -> str | None:
        for selector in selectors:
            if not selector:
                continue
            try:
                value = node.css(selector).get()
            except Exception:
                continue
            if value:
                cleaned = _clean_extracted_value(str(value))
                if cleaned:
                    return cleaned
        return None


TAG_RE = re.compile(r"<[^>]+>")
SPACE_RE = re.compile(r"\s+")


def _clean_extracted_value(value: str) -> str | None:
    cleaned = unescape(value)
    cleaned = TAG_RE.sub(" ", cleaned)
    cleaned = SPACE_RE.sub(" ", cleaned).strip()
    return cleaned or None
