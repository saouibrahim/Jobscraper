from collections.abc import Iterable
from html import unescape
import re
from typing import Any
from urllib.parse import urljoin

from .fetchers import LayeredScraplingFetcher
from .models import RawJobListing, ScrapeRequest, SourceConfig, SourceType


class ScraplingJobRunner:
    """Small synchronous runner used by previews and reusable from queue workers."""

    def scrape_preview(self, request: ScrapeRequest) -> list[RawJobListing]:
        page = self._fetch(request.source)
        api_jobs = self._extract_public_api_jobs(page, request.source)
        if api_jobs is not None:
            return self._filter_jobs(api_jobs, request.source)[: request.limit]

        cards = list(self._select_listing_cards(page, request.source))[: request.limit]

        if not cards:
            return []

        return self._filter_jobs(
            [self._extract_card(card, request.source) for card in cards],
            request.source,
        )[: request.limit]

    def _fetch(self, source: SourceConfig) -> Any:
        return LayeredScraplingFetcher().fetch(source)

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

    def _extract_public_api_jobs(self, page: Any, source: SourceConfig) -> list[RawJobListing] | None:
        if source.source_type not in {
            SourceType.GREENHOUSE,
            SourceType.LEVER,
            SourceType.ASHBY,
            SourceType.SMARTRECRUITERS,
        }:
            return None

        try:
            payload = page.json()
        except Exception:
            return None

        parsers = {
            SourceType.GREENHOUSE: self._greenhouse_jobs,
            SourceType.LEVER: self._lever_jobs,
            SourceType.ASHBY: self._ashby_jobs,
            SourceType.SMARTRECRUITERS: self._smartrecruiters_jobs,
        }
        return parsers[source.source_type](payload, source)

    def _greenhouse_jobs(self, payload: Any, source: SourceConfig) -> list[RawJobListing]:
        items = payload.get("jobs", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company="Greenhouse",
                location=(item.get("location") or {}).get("name"),
                description=item.get("content"),
                apply_url=item.get("absolute_url"),
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
        ]

    def _lever_jobs(self, payload: Any, source: SourceConfig) -> list[RawJobListing]:
        items = payload if isinstance(payload, list) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("text"),
                company="360Learning",
                location=(item.get("categories") or {}).get("location"),
                description=item.get("descriptionPlain") or item.get("description"),
                apply_url=item.get("hostedUrl") or item.get("applyUrl"),
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
        ]

    def _ashby_jobs(self, payload: Any, source: SourceConfig) -> list[RawJobListing]:
        items = payload.get("jobs", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company="Ashby",
                location=item.get("location"),
                description=item.get("descriptionPlain") or item.get("descriptionHtml"),
                apply_url=item.get("jobUrl") or item.get("applyUrl"),
                raw=item,
            )
            for item in items
            if isinstance(item, dict) and item.get("isListed", True)
        ]

    def _smartrecruiters_jobs(self, payload: Any, source: SourceConfig) -> list[RawJobListing]:
        items = payload.get("content", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("name"),
                company=((item.get("company") or {}).get("name") or "SmartRecruiters"),
                location=self._smartrecruiters_location(item.get("location") or {}),
                description=((item.get("jobAd") or {}).get("sections") or {}).get("jobDescription", {}).get("text"),
                apply_url=item.get("ref"),
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
        ]

    def _raw_api_job(
        self,
        source: SourceConfig,
        *,
        title: Any,
        company: Any,
        location: Any,
        description: Any,
        apply_url: Any,
        raw: dict[str, Any],
    ) -> RawJobListing:
        return RawJobListing(
            source_type=source.source_type,
            source_url=str(source.url),
            title=_clean_extracted_value(str(title)) if title else None,
            company=_clean_extracted_value(str(company)) if company else None,
            location=_clean_extracted_value(str(location)) if location else None,
            description=_clean_extracted_value(str(description)) if description else None,
            apply_url=str(apply_url) if apply_url else None,
            raw={**raw, "extractor": f"{source.source_type.value}_public_api"},
        )

    def _smartrecruiters_location(self, location: dict[str, Any]) -> str | None:
        parts = [
            location.get("city"),
            location.get("region"),
            location.get("country"),
        ]
        value = ", ".join(str(part) for part in parts if part)
        return value or None

    def _filter_jobs(self, jobs: list[RawJobListing], source: SourceConfig) -> list[RawJobListing]:
        keywords = [
            tag.split(":", 1)[1].strip().lower()
            for tag in source.metadata.get("tags", [])
            if isinstance(tag, str) and tag.lower().startswith("keyword:")
        ]
        locations = [
            tag.split(":", 1)[1].strip().lower()
            for tag in source.metadata.get("tags", [])
            if isinstance(tag, str) and tag.lower().startswith(("city:", "region:", "country:"))
        ]
        if not keywords and not locations:
            return jobs

        ranked = sorted(
            jobs,
            key=lambda job: self._job_relevance(job, keywords, locations),
            reverse=True,
        )
        matching = [job for job in ranked if self._job_relevance(job, keywords, locations) > 0]
        return matching or ranked

    def _job_relevance(self, job: RawJobListing, keywords: list[str], locations: list[str]) -> int:
        text = " ".join(
            part.lower()
            for part in [job.title, job.description, job.location]
            if part
        )
        keyword_score = sum(3 for keyword in keywords if keyword in text)
        location_score = sum(1 for location in locations if location in text)
        return keyword_score + location_score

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
