from collections.abc import Iterable
from dataclasses import dataclass
import hashlib
from html import unescape
import json
import os
import random
import re
import time
import unicodedata
from typing import Any
from urllib.error import HTTPError
from urllib.parse import quote, urlencode, urljoin
from urllib.request import Request, urlopen

from .fetchers import LayeredScraplingFetcher
from .models import RawJobListing, ScrapeRequest, SourceConfig, SourceType
from .normalization import normalize_employment_type
from .provider_coordination import ProviderCoordinator, provider_coordinator
from .robots import RobotsDisallowedError, robots_decision, wait_for_crawl_delay


@dataclass(frozen=True)
class ScrapePreviewResult:
    """Both halves of a scrape.

    `fetched_count` is what the source actually returned, before the relevance
    filter ran. Keeping only `jobs` is what made a run that fetched 400 listings
    and kept 3 report "3 found", which reads to the user as a broken source
    rather than a narrow filter.
    """

    jobs: list[RawJobListing]
    fetched_count: int


class ScraplingJobRunner:
    """Small synchronous runner used by previews and reusable from queue workers."""

    def __init__(self, coordinator: ProviderCoordinator | None = None) -> None:
        self._coordinator = coordinator or provider_coordinator

    def scrape_preview(self, request: ScrapeRequest) -> list[RawJobListing]:
        """Kept for callers that only want the surviving listings."""
        return self.scrape_preview_result(request).jobs

    def scrape_preview_result(self, request: ScrapeRequest) -> ScrapePreviewResult:
        official_jobs = self._fetch_official_api_jobs(request.source, request.limit)
        if official_jobs is not None:
            return self._previewed(official_jobs, request)

        page = self._fetch(request.source)
        api_jobs = self._extract_public_api_jobs(page, request.source)
        if api_jobs is not None:
            return self._previewed(api_jobs, request)

        # Note the asymmetry: the card path caps at `limit` *before* extraction,
        # so its fetched count is the number of cards taken, not the number the
        # page offered. Reporting the page total would mean extracting every
        # card just to count it.
        cards = list(self._select_listing_cards(page, request.source))[: request.limit]

        if not cards:
            return ScrapePreviewResult(jobs=[], fetched_count=0)

        return self._previewed(
            [self._extract_card(card, request.source) for card in cards], request
        )

    def _previewed(
        self, jobs: list[RawJobListing], request: ScrapeRequest
    ) -> ScrapePreviewResult:
        fetched, kept = self._filter_jobs(jobs, request.source)
        return ScrapePreviewResult(jobs=kept[: request.limit], fetched_count=fetched)

    def _fetch(self, source: SourceConfig) -> Any:
        """The single HTML entry point, and therefore the single robots gate.

        Deliberately not applied to the official API connectors above
        (_fetch_official_api_jobs): France Travail, Adzuna, Reed, Jooble,
        Careerjet, USAJOBS and the public job APIs are contracted endpoints with
        their own keys and terms. robots.txt governs crawling a site's pages, not
        calling an API it published for the purpose, and gating those on the
        host's robots file would switch off sources we are explicitly licensed
        to use.
        """

        decision = robots_decision(str(source.url))
        if not decision.allowed:
            raise RobotsDisallowedError(
                f"{source.url}: {decision.reason}. Not fetched."
            )
        wait_for_crawl_delay(decision)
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

    def _fetch_official_api_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing] | None:
        if source.source_type == SourceType.FRANCE_TRAVAIL:
            return self._france_travail_jobs(source, limit)
        if source.source_type == SourceType.USAJOBS:
            return self._usajobs_jobs(source, limit)
        if source.source_type == SourceType.ADZUNA:
            return self._adzuna_jobs(source, limit)
        if source.source_type == SourceType.REED:
            return self._reed_jobs(source, limit)
        if source.source_type == SourceType.JOOBLE:
            return self._jooble_jobs(source, limit)
        if source.source_type == SourceType.ARBEITNOW:
            return self._arbeitnow_jobs(source, limit)
        if source.source_type == SourceType.REMOTIVE:
            return self._remotive_jobs(source, limit)
        if source.source_type == SourceType.REMOTEOK:
            return self._remoteok_jobs(source, limit)
        if source.source_type == SourceType.JOBICY:
            return self._jobicy_jobs(source, limit)
        if source.source_type == SourceType.ARBEITSAGENTUR:
            return self._arbeitsagentur_jobs(source, limit)
        if source.source_type == SourceType.CAREERJET:
            return self._careerjet_jobs(source, limit)
        return None

    def _france_travail_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        client_id = _required_env("FRANCE_TRAVAIL_CLIENT_ID")
        client_secret = _required_env("FRANCE_TRAVAIL_CLIENT_SECRET")
        token = self._france_travail_token(client_id, client_secret)
        city = next(iter(self._metadata_values(source, "city")), "")
        endpoint = os.getenv(
            "FRANCE_TRAVAIL_SEARCH_URL",
            "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search",
        )
        items: list[dict[str, Any]] = []
        for query in self._api_search_queries(source):
            params = {
                "motsCles": query,
                "range": "0-149",
                "commune": FRANCE_TRAVAIL_COMMUNE_CODES.get(_normalized_text(city)),
            }
            search_url = f"{endpoint}?{urlencode({key: value for key, value in params.items() if value})}"
            payload = self._france_travail_json(
                search_url,
                headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
                cache_key=_provider_cache_key("france_travail", "search", search_url),
                cache_ttl=_env_int("FRANCE_TRAVAIL_CACHE_TTL_SECONDS", 120, minimum=15),
            )
            results = payload.get("resultats", []) if isinstance(payload, dict) else []
            items.extend(item for item in results if isinstance(item, dict))
        return [
            self._raw_api_job(
                source,
                title=item.get("intitule"),
                company=((item.get("entreprise") or {}).get("nom") or "Employer"),
                location=((item.get("lieuTravail") or {}).get("libelle")),
                description=item.get("description"),
                apply_url=(
                    (item.get("origineOffre") or {}).get("urlOrigine")
                    or (item.get("contact") or {}).get("urlPostulation")
                    or f"https://candidat.francetravail.fr/offres/recherche/detail/{item.get('id')}"
                ),
                employment_type=_joined_values(
                    item.get("typeContrat"),
                    item.get("typeContratLibelle"),
                    item.get("natureContrat"),
                ),
                raw=item,
            )
            for item in _deduplicate_api_items(items)
        ]

    def _france_travail_token(self, client_id: str, client_secret: str) -> str:
        token_key = _provider_cache_key("france_travail", "oauth", client_id)
        cached_token = self._coordinator.get_text(token_key)
        if cached_token:
            return cached_token

        with self._coordinator.singleflight(token_key):
            cached_token = self._coordinator.get_text(token_key)
            if cached_token:
                return cached_token

            token_url = os.getenv(
                "FRANCE_TRAVAIL_TOKEN_URL",
                "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=/partenaire",
            )
            scope = os.getenv(
                "FRANCE_TRAVAIL_SCOPE",
                "api_offresdemploiv2 o2dsoffre",
            )
            token_payload = urlencode(
                {
                    "grant_type": "client_credentials",
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "scope": scope,
                }
            ).encode("utf-8")
            payload = self._france_travail_json(
                token_url,
                method="POST",
                data=token_payload,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            token = payload.get("access_token") if isinstance(payload, dict) else None
            if not token:
                raise RuntimeError("France Travail authentication did not return an access token.")
            expires_in = int(payload.get("expires_in") or 1499)
            safety_seconds = _env_int(
                "FRANCE_TRAVAIL_TOKEN_SAFETY_SECONDS",
                60,
                minimum=15,
            )
            self._coordinator.set_text(
                token_key,
                str(token),
                max(60, expires_in - safety_seconds),
            )
            return str(token)

    def _france_travail_json(
        self,
        url: str,
        *,
        method: str = "GET",
        data: bytes | None = None,
        headers: dict[str, str] | None = None,
        cache_key: str | None = None,
        cache_ttl: int = 0,
    ) -> Any:
        if cache_key:
            cached = self._coordinator.get_json(cache_key)
            if cached is not None:
                return cached

        if cache_key:
            with self._coordinator.singleflight(cache_key):
                cached = self._coordinator.get_json(cache_key)
                if cached is not None:
                    return cached
                return self._france_travail_json_uncached(
                    url,
                    method=method,
                    data=data,
                    headers=headers,
                    cache_key=cache_key,
                    cache_ttl=cache_ttl,
                )
        return self._france_travail_json_uncached(
            url,
            method=method,
            data=data,
            headers=headers,
            cache_key=None,
            cache_ttl=0,
        )

    def _france_travail_json_uncached(
        self,
        url: str,
        *,
        method: str,
        data: bytes | None,
        headers: dict[str, str] | None,
        cache_key: str | None,
        cache_ttl: int,
    ) -> Any:
        prefer_redis = _env_bool(
            "FRANCE_TRAVAIL_REQUIRE_REDIS",
            False,
        )
        max_retries = _env_int("FRANCE_TRAVAIL_MAX_RETRIES", 3, minimum=0, maximum=6)
        rate_limit = _env_int(
            "FRANCE_TRAVAIL_RATE_LIMIT_PER_SECOND",
            8,
            minimum=1,
            maximum=9,
        )
        if prefer_redis and not self._coordinator.distributed_available:
            rate_limit = min(
                rate_limit,
                _env_int(
                    "FRANCE_TRAVAIL_LOCAL_FALLBACK_RATE_LIMIT_PER_SECOND",
                    1,
                    minimum=1,
                    maximum=3,
                ),
            )
        for attempt in range(max_retries + 1):
            self._coordinator.wait_for_slot("france_travail", limit=rate_limit)
            try:
                payload = _request_json(url, method=method, data=data, headers=headers)
                if cache_key and cache_ttl > 0:
                    self._coordinator.set_json(cache_key, payload, cache_ttl)
                return payload
            except HTTPError as exc:
                if exc.code != 429 or attempt >= max_retries:
                    raise
                retry_after = exc.headers.get("Retry-After") if exc.headers else None
                delay = _retry_delay(attempt, retry_after)
                time.sleep(delay)
        raise RuntimeError("France Travail request retries were exhausted.")

    def _usajobs_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        api_key = _required_env("USAJOBS_API_KEY")
        user_agent = _required_env("USAJOBS_USER_AGENT")
        location = self._preferred_location(source)
        endpoint = os.getenv("USAJOBS_SEARCH_URL", "https://data.usajobs.gov/api/Search")
        items: list[dict[str, Any]] = []
        for query in self._api_search_queries(source):
            params = {
                "Keyword": query,
                "LocationName": location,
                "ResultsPerPage": str(min(limit, 500)),
            }
            payload = _request_json(
                f"{endpoint}?{urlencode({key: value for key, value in params.items() if value})}",
                headers={
                    "Host": "data.usajobs.gov",
                    "User-Agent": user_agent,
                    "Authorization-Key": api_key,
                    "Accept": "application/json",
                },
            )
            result = payload.get("SearchResult", {}) if isinstance(payload, dict) else {}
            results = result.get("SearchResultItems", []) if isinstance(result, dict) else []
            items.extend(item for item in results if isinstance(item, dict))
        jobs = []
        for item in _deduplicate_api_items(items):
            descriptor = item.get("MatchedObjectDescriptor", {})
            details = ((descriptor.get("UserArea") or {}).get("Details") or {})
            jobs.append(
                self._raw_api_job(
                    source,
                    title=descriptor.get("PositionTitle"),
                    company=descriptor.get("OrganizationName"),
                    location=descriptor.get("PositionLocationDisplay"),
                    description=details.get("JobSummary") or details.get("MajorDuties"),
                    apply_url=descriptor.get("PositionURI"),
                    employment_type=_joined_values(
                        descriptor.get("PositionSchedule"),
                        descriptor.get("PositionOfferingType"),
                        details.get("JobCategory"),
                    ),
                    raw=item,
                )
            )
        return jobs

    def _adzuna_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        app_id = _required_env("ADZUNA_APP_ID")
        app_key = _required_env("ADZUNA_APP_KEY")
        country = next(iter(self._metadata_values(source, "country")), "")
        country_code = ADZUNA_COUNTRY_CODES.get(_normalized_text(country))
        if not country_code:
            raise RuntimeError(f"Adzuna is not configured for the selected country: {country or 'unknown'}.")
        endpoint = f"https://api.adzuna.com/v1/api/jobs/{country_code}/search/1"
        items: list[dict[str, Any]] = []
        for query in self._api_search_queries(source):
            params = {
                "app_id": app_id,
                "app_key": app_key,
                "results_per_page": str(min(limit, 50)),
                "what": query,
                "where": self._preferred_location(source),
                "content-type": "application/json",
            }
            payload = _request_json(
                f"{endpoint}?{urlencode({key: value for key, value in params.items() if value})}",
                headers={"Accept": "application/json"},
            )
            results = payload.get("results", []) if isinstance(payload, dict) else []
            items.extend(item for item in results if isinstance(item, dict))
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=((item.get("company") or {}).get("display_name") or "Employer"),
                location=((item.get("location") or {}).get("display_name")),
                description=item.get("description"),
                apply_url=item.get("redirect_url"),
                employment_type=_joined_values(
                    item.get("contract_type"),
                    item.get("contract_time"),
                ),
                raw=item,
            )
            for item in _deduplicate_api_items(items)
        ]

    def _reed_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        api_key = _required_env("REED_API_KEY")
        endpoint = os.getenv(
            "REED_SEARCH_URL",
            "https://www.reed.co.uk/api/1.0/search",
        )
        items: list[dict[str, Any]] = []
        for query in self._api_search_queries(source):
            params = {
                "keywords": query,
                "locationName": self._preferred_location(source),
                "resultsToTake": str(min(limit, 100)),
            }
            payload = _request_json(
                f"{endpoint}?{urlencode({key: value for key, value in params.items() if value})}",
                headers={
                    "Accept": "application/json",
                    "Authorization": _basic_auth_username(api_key),
                    "User-Agent": "JobScraper/1.0",
                },
            )
            results = payload.get("results", []) if isinstance(payload, dict) else []
            items.extend(item for item in results if isinstance(item, dict))
        return [
            self._raw_api_job(
                source,
                title=item.get("jobTitle"),
                company=item.get("employerName") or "Employer",
                location=item.get("locationName"),
                description=item.get("jobDescription") or item.get("description"),
                apply_url=item.get("jobUrl") or item.get("externalUrl"),
                employment_type=" ".join(
                    str(value)
                    for value in (
                        item.get("contractType"),
                        item.get("jobType"),
                    )
                    if value
                ),
                raw=item,
            )
            for item in _deduplicate_api_items(items)
        ]

    def _jooble_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        api_key = _required_env("JOOBLE_API_KEY")
        items: list[dict[str, Any]] = []
        for query in self._api_search_queries(source):
            payload = _request_json(
                f"https://jooble.org/api/{api_key}",
                method="POST",
                data=json.dumps(
                    {
                        "keywords": query,
                        "location": self._preferred_location(source),
                        "page": 1,
                        "ResultOnPage": min(limit, 50),
                    }
                ).encode("utf-8"),
                headers={"Content-Type": "application/json", "Accept": "application/json"},
            )
            results = payload.get("jobs", []) if isinstance(payload, dict) else []
            items.extend(item for item in results if isinstance(item, dict))
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=item.get("company") or "Employer",
                location=item.get("location"),
                description=item.get("snippet"),
                apply_url=item.get("link"),
                employment_type=_joined_values(item.get("type")),
                raw=item,
            )
            for item in _deduplicate_api_items(items)
        ]

    def _arbeitsagentur_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        """Germany's federal employment agency, the counterpart to France Travail.
        The X-API-Key below is the published constant for the public job board,
        not a secret, so this source needs no configuration."""
        items: list[dict[str, Any]] = []
        for query in self._api_search_queries(source):
            params = {"size": min(limit, 50), "page": 1}
            if query:
                params["was"] = query
            location = self._preferred_location(source)
            if location:
                params["wo"] = location
            payload = _request_json(
                "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs"
                f"?{urlencode(params)}",
                headers={
                    "Accept": "application/json",
                    "X-API-Key": os.getenv("ARBEITSAGENTUR_API_KEY", "jobboerse-jobsuche"),
                },
            )
            results = payload.get("stellenangebote", []) if isinstance(payload, dict) else []
            items.extend(item for item in results if isinstance(item, dict))
        return [
            self._raw_api_job(
                source,
                title=item.get("titel") or item.get("beruf"),
                company=item.get("arbeitgeber") or "Employer",
                location=_arbeitsagentur_location(item.get("arbeitsort")),
                description=item.get("beruf"),
                apply_url=_arbeitsagentur_url(item),
                raw=item,
            )
            for item in _deduplicate_api_items(items)
        ]

    def _careerjet_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        """Careerjet requires user_ip and user_agent identifying whoever triggered
        the search. Scrapes run server-side on a schedule, and forwarding a real
        user's IP to a third party is personal data under GDPR, so this sends the
        service's own identity instead. Careerjet then rate-limits us as one
        caller, which is correct for a server-side integration."""
        affid = _required_env("CAREERJET_AFFID")
        user_ip = os.getenv("CAREERJET_USER_IP", "").strip()
        user_agent = os.getenv("CAREERJET_USER_AGENT", "JobScraper/1.0").strip()
        if not user_ip:
            return []
        items: list[dict[str, Any]] = []
        for query in self._api_search_queries(source):
            params = {
                "affid": affid,
                "user_ip": user_ip,
                "user_agent": user_agent,
                "url": os.getenv("CAREERJET_SITE_URL", "https://www.jobscraper.app"),
                "pagesize": min(limit, 50),
                "keywords": query,
                "location": self._preferred_location(source),
            }
            payload = _request_json(
                f"https://public.api.careerjet.net/search?{urlencode(params)}",
                headers={"Accept": "application/json"},
            )
            results = payload.get("jobs", []) if isinstance(payload, dict) else []
            items.extend(item for item in results if isinstance(item, dict))
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=item.get("company") or "Employer",
                location=item.get("locations"),
                description=item.get("description"),
                apply_url=item.get("url"),
                raw=item,
            )
            for item in _deduplicate_api_items(items)
        ]

    def _arbeitnow_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        payload = _request_json(
            "https://www.arbeitnow.com/api/job-board-api",
            headers={"Accept": "application/json", "User-Agent": "JobScraper/1.0"},
        )
        items = payload.get("data", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=item.get("company_name") or "Employer",
                location=item.get("location"),
                description=item.get("description"),
                apply_url=item.get("url"),
                employment_type=_joined_values(item.get("job_types")),
                raw=item,
            )
            for item in items[: max(limit * 4, 50)]
            if isinstance(item, dict)
        ]

    def _remotive_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        keywords = self._metadata_values(source, "keyword")
        params = {
            "search": " ".join(keywords[:3]),
            "limit": str(min(max(limit * 3, 20), 100)),
        }
        payload = _request_json(
            f"https://remotive.com/api/remote-jobs?{urlencode(params)}",
            headers={"Accept": "application/json", "User-Agent": "JobScraper/1.0"},
        )
        items = payload.get("jobs", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=item.get("company_name") or "Employer",
                location=item.get("candidate_required_location") or "Remote",
                description=item.get("description"),
                apply_url=item.get("url"),
                employment_type=_joined_values(item.get("job_type")),
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
        ]

    def _remoteok_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        payload = _request_json(
            "https://remoteok.com/api",
            headers={"Accept": "application/json", "User-Agent": "JobScraper/1.0"},
        )
        items = payload if isinstance(payload, list) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("position"),
                company=item.get("company") or "Employer",
                location=item.get("location") or "Worldwide",
                description=item.get("description"),
                apply_url=item.get("apply_url") or item.get("url"),
                raw=item,
            )
            for item in items[: max(limit * 5, 100)]
            if isinstance(item, dict) and item.get("position")
        ]

    def _jobicy_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        params = {
            "count": str(min(max(limit * 3, 20), 50)),
        }
        payload = _request_json(
            f"https://jobicy.com/api/v2/remote-jobs?{urlencode(params)}",
            headers={"Accept": "application/json", "User-Agent": "JobScraper/1.0"},
        )
        items = payload.get("jobs", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("jobTitle"),
                company=item.get("companyName") or "Employer",
                location=item.get("jobGeo") or "Remote",
                description=item.get("jobDescription") or item.get("jobExcerpt"),
                apply_url=item.get("url"),
                employment_type=_joined_values(item.get("jobType")),
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
        ]

    def _greenhouse_jobs(self, payload: Any, source: SourceConfig) -> list[RawJobListing]:
        items = payload.get("jobs", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=self._source_company(source, "Greenhouse employer"),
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
                company=self._source_company(source, "Lever employer"),
                location=(item.get("categories") or {}).get("location"),
                description=item.get("descriptionPlain") or item.get("description"),
                apply_url=item.get("hostedUrl") or item.get("applyUrl"),
                employment_type=_joined_values(
                    (item.get("categories") or {}).get("commitment"),
                ),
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
                company=self._source_company(source, "Ashby employer"),
                location=item.get("location"),
                description=item.get("descriptionPlain") or item.get("descriptionHtml"),
                apply_url=item.get("jobUrl") or item.get("applyUrl"),
                employment_type=_joined_values(item.get("employmentType")),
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
                employment_type=_joined_values(item.get("typeOfEmployment")),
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
        employment_type: Any = None,
    ) -> RawJobListing:
        return RawJobListing(
            source_type=source.source_type,
            source_url=str(source.url),
            title=_clean_extracted_value(str(title)) if title else None,
            company=_clean_extracted_value(str(company)) if company else None,
            location=_clean_extracted_value(str(location)) if location else None,
            description=_clean_extracted_value(str(description)) if description else None,
            apply_url=str(apply_url) if apply_url else None,
            employment_type=(
                _clean_extracted_value(str(employment_type))
                if employment_type
                else None
            ),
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

    def _source_company(self, source: SourceConfig, fallback: str) -> str:
        name = str(source.metadata.get("source_name") or "").strip()
        for suffix in (" careers", " jobs", " job board"):
            if name.lower().endswith(suffix):
                name = name[: -len(suffix)].strip()
                break
        return name or fallback

    def _filter_jobs(
        self, jobs: list[RawJobListing], source: SourceConfig
    ) -> tuple[int, list[RawJobListing]]:
        """Returns (fetched, kept). The caller needs both to be honest."""
        keywords = self._metadata_values(source, "keyword")
        cities = self._metadata_values(source, "city")
        regions = self._metadata_values(source, "region")
        countries = self._metadata_values(source, "country")
        employment_types = {
            value.replace("-", "_").lower()
            for value in self._metadata_values(source, "employment-type")
            if value and value.lower() != "any"
        }
        remote_allowed = "remote-allowed" in {
            str(tag).strip().lower()
            for tag in source.metadata.get("tags", [])
        }
        if not keywords and not cities and not regions and not countries:
            return len(jobs), jobs

        # Score once per listing. This previously ran _job_relevance twice for
        # every job — once as the sort key, once in the filter — which is 2N
        # evaluations where N does. Harmless across the API sources, but this is
        # the hot path the moment HTML scraping multiplies listing counts.
        scored = [
            (
                self._job_relevance(
                    job,
                    keywords,
                    cities,
                    regions,
                    countries,
                    remote_allowed,
                    employment_types,
                ),
                job,
            )
            for job in jobs
        ]
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return len(jobs), [job for score, job in scored if score > 0]

    def _job_relevance(
        self,
        job: RawJobListing,
        keywords: list[str],
        cities: list[str],
        regions: list[str],
        countries: list[str],
        remote_allowed: bool,
        employment_types: set[str],
    ) -> int:
        title = _normalized_text(job.title or "")
        description = _normalized_text(job.description or "")
        location = _normalized_text(job.location or "")
        keyword_score = max(
            (self._role_match_score(keyword, title, description) for keyword in keywords),
            default=1,
        )
        if keywords and keyword_score <= 0:
            return 0

        remote_text = f"{location} {description}"
        is_remote = any(marker in remote_text for marker in REMOTE_MARKERS)
        location_score = self._location_score(
            location,
            cities,
            regions,
            countries,
            remote_allowed and is_remote and _remote_location_matches(location, countries),
        )
        if (cities or regions or countries) and location_score <= 0:
            return 0
        if employment_types:
            job_type = normalize_employment_type(
                job.employment_type,
                job.title,
                job.description,
                job.raw,
            )
            if job_type not in employment_types:
                return 0
        return keyword_score + location_score

    def _role_match_score(self, keyword: str, title: str, description: str) -> int:
        phrase = _normalized_text(keyword)
        if not phrase:
            return 0
        if phrase in title:
            return 20
        phrase_tokens = _role_tokens(phrase)
        title_tokens = set(_role_tokens(title))
        if phrase_tokens:
            overlap = sum(1 for token in phrase_tokens if token in title_tokens)
            if overlap == len(phrase_tokens):
                return 14
            if len(phrase_tokens) >= 2 and overlap / len(phrase_tokens) >= 0.66:
                return 10

            # Family match, scored below every literal tier so a real match
            # always outranks a near one. This turns the filter from excluding
            # to ranking: "Sales Engineer" surfacing low for a "developer"
            # search is a far better failure than the 99% discard rate that
            # literal-only matching produced.
            family_overlap = sum(
                1
                for token in phrase_tokens
                if _family_equivalents(token) & title_tokens
            )
            if family_overlap == len(phrase_tokens):
                return 8
            if len(phrase_tokens) >= 2 and family_overlap / len(phrase_tokens) >= 0.66:
                return 6
        return 0

    def _location_score(
        self,
        location: str,
        cities: list[str],
        regions: list[str],
        countries: list[str],
        remote_match: bool,
    ) -> int:
        if remote_match:
            return 6
        if cities:
            return 8 if any(_location_matches(location, city) for city in cities) else 0
        if regions:
            return 5 if any(_location_matches(location, region) for region in regions) else 0
        if countries:
            return 3 if any(_location_matches(location, country) for country in countries) else 0
        return 1

    def _metadata_values(self, source: SourceConfig, prefix: str) -> list[str]:
        marker = f"{prefix.lower()}:"
        return [
            tag.split(":", 1)[1].strip()
            for tag in source.metadata.get("tags", [])
            if isinstance(tag, str) and tag.lower().startswith(marker)
        ]

    def _api_search_queries(self, source: SourceConfig) -> list[str]:
        keywords = self._metadata_values(source, "keyword")[:3] or [""]
        employment_types = [
            value.replace("-", "_").lower()
            for value in self._metadata_values(source, "employment-type")
            if value and value.lower() != "any"
        ]
        country = next(iter(self._metadata_values(source, "country")), "")
        qualifier = (
            _employment_query_qualifier(employment_types[0], country)
            if len(employment_types) == 1
            else ""
        )
        queries = [
            " ".join(part for part in (keyword, qualifier) if part).strip()
            for keyword in keywords
        ]
        return list(dict.fromkeys(query for query in queries if query)) or [""]

    def _preferred_location(self, source: SourceConfig) -> str:
        parts = [
            *self._metadata_values(source, "city")[:1],
            *self._metadata_values(source, "region")[:1],
            *self._metadata_values(source, "country")[:1],
        ]
        return ", ".join(dict.fromkeys(part for part in parts if part))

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
WORD_RE = re.compile(r"[\w+#.]+", flags=re.UNICODE)
GENERIC_ROLE_TOKENS = {
    "and",
    "associate",
    "intern",
    "internship",
    "junior",
    "lead",
    "mid",
    "senior",
}
REMOTE_MARKERS = (
    "remote",
    "work from home",
    "home based",
    "distributed",
    "teletravail",
    "a distance",
    "remoto",
    "homeoffice",
    "fernarbeit",
    "عن بعد",
    "दूरस्थ",
)
ROLE_TOKEN_ALIASES = {
    "cybersecurity": "security",
    "cyber": "security",
    "infosec": "security",
    "securite": "security",
    "sicherheit": "security",
    "امن": "security",
    "backend": "backend",
    "back": "backend",
    "server": "backend",
    "pentester": "penetration",
    "pentesting": "penetration",
    "offensive": "penetration",
    "ml": "machine",
    "ai": "machine",
    "ingenieur": "engineer",
    "ingeniero": "engineer",
    "entwickler": "developer",
    "developpeur": "developer",
    "analyste": "analyst",
    "analista": "analyst",
}
ROLE_FAMILIES: tuple[frozenset[str], ...] = (
    # Words a job seeker uses interchangeably but boards do not. Applied AFTER
    # ROLE_TOKEN_ALIASES, so these are canonical tokens.
    #
    # This exists because of a measured failure: across the same 181 listings,
    # the keyword "developer" kept 1 and "engineer" kept 31. Remote boards title
    # roles "Software Engineer"; somebody searching "developer" wants precisely
    # those and saw almost nothing. See scripts/diagnose-relevance-filter.py.
    frozenset({"developer", "engineer", "programmer", "coder"}),
    frozenset({"analyst", "scientist"}),
    frozenset({"devops", "sre", "platform", "infrastructure"}),
    frozenset({"designer", "ux", "ui"}),
    frozenset({"marketing", "growth"}),
    frozenset({"support", "helpdesk"}),
    frozenset({"accountant", "accounting", "comptable"}),
    frozenset({"nurse", "infirmier"}),
    frozenset({"teacher", "professeur", "enseignant"}),
)

ROLE_FAMILY_BY_TOKEN: dict[str, frozenset[str]] = {
    token: family for family in ROLE_FAMILIES for token in family
}


def _family_equivalents(token: str) -> frozenset[str]:
    """Tokens a seeker would accept in place of this one."""
    return ROLE_FAMILY_BY_TOKEN.get(token, frozenset({token}))


LOCATION_ALIASES = {
    "munich": ("munich", "munchen", "muenchen"),
    "bangalore": ("bangalore", "bengaluru"),
    "bengaluru": ("bangalore", "bengaluru"),
    "new york city": ("new york city", "new york"),
    "delhi ncr": ("delhi ncr", "new delhi", "gurugram", "gurgaon", "noida"),
    "united states": ("united states", "usa", "u s"),
    "usa": ("united states", "usa", "u s"),
    "united arab emirates": ("united arab emirates", "uae"),
    "uae": ("united arab emirates", "uae"),
}
COUNTRY_LOCATION_MARKERS = {
    "austria": ("austria",),
    "belgium": ("belgium", "belgique"),
    "china": ("china",),
    "czech republic": ("czech republic", "czechia"),
    "denmark": ("denmark",),
    "finland": ("finland",),
    "france": ("france",),
    "germany": ("germany", "deutschland"),
    "india": ("india",),
    "indonesia": ("indonesia",),
    "ireland": ("ireland",),
    "italy": ("italy", "italia"),
    "japan": ("japan",),
    "luxembourg": ("luxembourg",),
    "malaysia": ("malaysia",),
    "netherlands": ("netherlands", "the netherlands"),
    "philippines": ("philippines",),
    "poland": ("poland",),
    "portugal": ("portugal",),
    "qatar": ("qatar",),
    "saudi arabia": ("saudi arabia",),
    "singapore": ("singapore",),
    "south korea": ("south korea", "korea"),
    "spain": ("spain", "espana"),
    "sweden": ("sweden",),
    "switzerland": ("switzerland", "suisse"),
    "taiwan": ("taiwan",),
    "thailand": ("thailand",),
    "united arab emirates": ("united arab emirates", "uae"),
    "united kingdom": ("united kingdom", "great britain", "uk"),
    "united states": ("united states", "usa", "u s"),
    "vietnam": ("vietnam",),
}
ADZUNA_COUNTRY_CODES = {
    "australia": "au",
    "austria": "at",
    "brazil": "br",
    "canada": "ca",
    "france": "fr",
    "germany": "de",
    "india": "in",
    "italy": "it",
    "netherlands": "nl",
    "new zealand": "nz",
    "poland": "pl",
    "singapore": "sg",
    "south africa": "za",
    "spain": "es",
    "switzerland": "ch",
    "united kingdom": "gb",
    "uk": "gb",
    "united states": "us",
    "usa": "us",
    "us": "us",
}
FRANCE_TRAVAIL_COMMUNE_CODES = {
    "bordeaux": "33063",
    "lille": "59350",
    "lyon": "69123",
    "nantes": "44109",
    "paris": "75056",
    "toulouse": "31555",
}
EMPLOYMENT_QUERY_TERMS = {
    "apprenticeship": {"france": "alternance", "default": "apprenticeship"},
    "internship": {"france": "stage", "default": "internship"},
    "fixed_term": {"france": "CDD", "default": "fixed term"},
    "permanent": {"france": "CDI", "default": "permanent"},
    "temporary": {"france": "intérim", "default": "temporary"},
    "part_time": {"default": "part time"},
    "full_time": {"default": "full time"},
    "freelance": {"default": "freelance"},
    "contract": {"default": "contract"},
    "volunteer": {"default": "volunteer"},
}


def _clean_extracted_value(value: str) -> str | None:
    cleaned = unescape(value)
    cleaned = TAG_RE.sub(" ", cleaned)
    cleaned = SPACE_RE.sub(" ", cleaned).strip()
    return cleaned or None


def _normalized_text(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", unescape(value).casefold())
    without_marks = "".join(character for character in decomposed if not unicodedata.combining(character))
    return " ".join(WORD_RE.findall(without_marks))


def _role_tokens(value: str) -> list[str]:
    return [
        ROLE_TOKEN_ALIASES.get(token, token)
        for token in WORD_RE.findall(_normalized_text(value))
        if (len(token) >= 3 or token in ROLE_TOKEN_ALIASES)
        and token not in GENERIC_ROLE_TOKENS
    ]


def _location_matches(location: str, requested: str) -> bool:
    normalized_requested = _normalized_text(requested)
    aliases = LOCATION_ALIASES.get(normalized_requested, (normalized_requested,))
    return any(alias in location for alias in aliases)


def _remote_location_matches(location: str, requested_countries: list[str]) -> bool:
    if not requested_countries:
        return True
    explicit_countries = {
        country
        for country, markers in COUNTRY_LOCATION_MARKERS.items()
        if any(_contains_location_marker(location, marker) for marker in markers)
    }
    if not explicit_countries:
        return True
    return any(
        any(
            _contains_location_marker(location, marker)
            for marker in COUNTRY_LOCATION_MARKERS.get(
                _normalized_text(country),
                (_normalized_text(country),),
            )
        )
        for country in requested_countries
    )


def _contains_location_marker(location: str, marker: str) -> bool:
    return f" {_normalized_text(marker)} " in f" {location} "


def _required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"{name} is required for this official job source.")
    return value


def _env_int(
    name: str,
    default: int,
    *,
    minimum: int,
    maximum: int | None = None,
) -> int:
    try:
        value = int(os.getenv(name, str(default)))
    except ValueError:
        value = default
    value = max(minimum, value)
    return min(value, maximum) if maximum is not None else value


def _env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _provider_cache_key(provider: str, purpose: str, value: str) -> str:
    digest = hashlib.sha256(value.encode("utf-8")).hexdigest()[:24]
    return f"jobscraper:provider:{provider}:{purpose}:{digest}"


def _retry_delay(attempt: int, retry_after: str | None) -> float:
    if retry_after:
        try:
            return min(30.0, max(0.5, float(retry_after)))
        except ValueError:
            pass
    return min(30.0, (2**attempt) + random.uniform(0.1, 0.5))


def _basic_auth_username(username: str) -> str:
    import base64

    token = base64.b64encode(f"{username}:".encode("utf-8")).decode("ascii")
    return f"Basic {token}"


def _joined_values(*values: Any) -> str | None:
    parts: list[str] = []
    for value in values:
        if value is None:
            continue
        if isinstance(value, dict):
            parts.extend(str(item) for item in value.values() if item is not None)
        elif isinstance(value, (list, tuple, set)):
            for item in value:
                if isinstance(item, dict):
                    parts.extend(str(nested) for nested in item.values() if nested is not None)
                elif item is not None:
                    parts.append(str(item))
        else:
            parts.append(str(value))
    joined = " ".join(parts).strip()
    return joined or None


def _employment_query_qualifier(employment_type: str, country: str) -> str:
    terms = EMPLOYMENT_QUERY_TERMS.get(employment_type, {})
    return terms.get(_normalized_text(country), terms.get("default", ""))


def _arbeitsagentur_location(value: Any) -> str | None:
    if not isinstance(value, dict):
        return None
    parts = [value.get("ort"), value.get("region"), value.get("land")]
    return _joined_values(list(dict.fromkeys(part for part in parts if part)))


def _arbeitsagentur_url(item: dict[str, Any]) -> str | None:
    external = item.get("externeUrl")
    if isinstance(external, str) and external.strip():
        return external.strip()
    reference = item.get("refnr")
    if isinstance(reference, str) and reference.strip():
        return f"https://www.arbeitsagentur.de/jobsuche/jobdetail/{quote(reference.strip(), safe='')}"
    return None


def _deduplicate_api_items(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[str] = set()
    unique: list[dict[str, Any]] = []
    for item in items:
        identity = str(
            item.get("id")
            or item.get("jobId")
            or item.get("positionId")
            or item.get("redirect_url")
            or item.get("jobUrl")
            or item.get("link")
            or item
        )
        if identity in seen:
            continue
        seen.add(identity)
        unique.append(item)
    return unique


def _request_json(
    url: str,
    *,
    method: str = "GET",
    data: bytes | None = None,
    headers: dict[str, str] | None = None,
) -> Any:
    request = Request(url, data=data, headers=headers or {}, method=method)
    with urlopen(request, timeout=30) as response:
        status = getattr(response, "status", None) or getattr(response, "code", None)
        body = response.read().decode("utf-8")

        if status == 204 or not body.strip():
            if status and 200 <= status < 300:
                return {}
            raise RuntimeError(
                f"Empty response body from {method} {url} with HTTP status {status}"
            )

        return json.loads(body)
