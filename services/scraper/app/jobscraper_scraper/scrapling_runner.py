from collections.abc import Iterable
from html import unescape
import json
import os
import re
import unicodedata
from typing import Any
from urllib.parse import urlencode, urljoin
from urllib.request import Request, urlopen

from .fetchers import LayeredScraplingFetcher
from .models import RawJobListing, ScrapeRequest, SourceConfig, SourceType


class ScraplingJobRunner:
    """Small synchronous runner used by previews and reusable from queue workers."""

    def scrape_preview(self, request: ScrapeRequest) -> list[RawJobListing]:
        official_jobs = self._fetch_official_api_jobs(request.source, request.limit)
        if official_jobs is not None:
            return self._filter_jobs(official_jobs, request.source)[: request.limit]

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
        return None

    def _france_travail_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        client_id = _required_env("FRANCE_TRAVAIL_CLIENT_ID")
        client_secret = _required_env("FRANCE_TRAVAIL_CLIENT_SECRET")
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
        token = _request_json(
            token_url,
            method="POST",
            data=token_payload,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        ).get("access_token")
        if not token:
            raise RuntimeError("France Travail authentication did not return an access token.")

        keywords = self._metadata_values(source, "keyword")
        params = {
            "motsCles": " ".join(keywords[:3]),
            "range": "0-149",
        }
        endpoint = os.getenv(
            "FRANCE_TRAVAIL_SEARCH_URL",
            "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search",
        )
        payload = _request_json(
            f"{endpoint}?{urlencode(params)}",
            headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
        )
        items = payload.get("resultats", []) if isinstance(payload, dict) else []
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
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
        ]

    def _usajobs_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        api_key = _required_env("USAJOBS_API_KEY")
        user_agent = _required_env("USAJOBS_USER_AGENT")
        keywords = self._metadata_values(source, "keyword")
        location = self._preferred_location(source)
        params = {
            "Keyword": " ".join(keywords[:3]),
            "LocationName": location,
            "ResultsPerPage": str(min(limit, 500)),
        }
        endpoint = os.getenv("USAJOBS_SEARCH_URL", "https://data.usajobs.gov/api/Search")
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
        items = result.get("SearchResultItems", []) if isinstance(result, dict) else []
        jobs = []
        for item in items:
            descriptor = item.get("MatchedObjectDescriptor", {}) if isinstance(item, dict) else {}
            details = ((descriptor.get("UserArea") or {}).get("Details") or {})
            jobs.append(
                self._raw_api_job(
                    source,
                    title=descriptor.get("PositionTitle"),
                    company=descriptor.get("OrganizationName"),
                    location=descriptor.get("PositionLocationDisplay"),
                    description=details.get("JobSummary") or details.get("MajorDuties"),
                    apply_url=descriptor.get("PositionURI"),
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
        keywords = self._metadata_values(source, "keyword")
        params = {
            "app_id": app_id,
            "app_key": app_key,
            "results_per_page": str(min(limit, 50)),
            "what": " ".join(keywords[:3]),
            "where": self._preferred_location(source),
            "content-type": "application/json",
        }
        endpoint = f"https://api.adzuna.com/v1/api/jobs/{country_code}/search/1"
        payload = _request_json(
            f"{endpoint}?{urlencode({key: value for key, value in params.items() if value})}",
            headers={"Accept": "application/json"},
        )
        items = payload.get("results", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=((item.get("company") or {}).get("display_name") or "Employer"),
                location=((item.get("location") or {}).get("display_name")),
                description=item.get("description"),
                apply_url=item.get("redirect_url"),
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
        ]

    def _jooble_jobs(
        self,
        source: SourceConfig,
        limit: int,
    ) -> list[RawJobListing]:
        api_key = _required_env("JOOBLE_API_KEY")
        payload = _request_json(
            f"https://jooble.org/api/{api_key}",
            method="POST",
            data=json.dumps(
                {
                    "keywords": " ".join(self._metadata_values(source, "keyword")[:3]),
                    "location": self._preferred_location(source),
                    "page": 1,
                    "ResultOnPage": min(limit, 50),
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json", "Accept": "application/json"},
        )
        items = payload.get("jobs", []) if isinstance(payload, dict) else []
        return [
            self._raw_api_job(
                source,
                title=item.get("title"),
                company=item.get("company") or "Employer",
                location=item.get("location"),
                description=item.get("snippet"),
                apply_url=item.get("link"),
                raw=item,
            )
            for item in items
            if isinstance(item, dict)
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

    def _source_company(self, source: SourceConfig, fallback: str) -> str:
        name = str(source.metadata.get("source_name") or "").strip()
        for suffix in (" careers", " jobs", " job board"):
            if name.lower().endswith(suffix):
                name = name[: -len(suffix)].strip()
                break
        return name or fallback

    def _filter_jobs(self, jobs: list[RawJobListing], source: SourceConfig) -> list[RawJobListing]:
        keywords = self._metadata_values(source, "keyword")
        cities = self._metadata_values(source, "city")
        regions = self._metadata_values(source, "region")
        countries = self._metadata_values(source, "country")
        remote_allowed = "remote-allowed" in {
            str(tag).strip().lower()
            for tag in source.metadata.get("tags", [])
        }
        if not keywords and not cities and not regions and not countries:
            return jobs

        ranked = sorted(
            jobs,
            key=lambda job: self._job_relevance(
                job,
                keywords,
                cities,
                regions,
                countries,
                remote_allowed,
            ),
            reverse=True,
        )
        return [
            job
            for job in ranked
            if self._job_relevance(
                job,
                keywords,
                cities,
                regions,
                countries,
                remote_allowed,
            )
            > 0
        ]

    def _job_relevance(
        self,
        job: RawJobListing,
        keywords: list[str],
        cities: list[str],
        regions: list[str],
        countries: list[str],
        remote_allowed: bool,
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


def _request_json(
    url: str,
    *,
    method: str = "GET",
    data: bytes | None = None,
    headers: dict[str, str] | None = None,
) -> Any:
    request = Request(url, data=data, headers=headers or {}, method=method)
    with urlopen(request, timeout=30) as response:
        payload = json.loads(response.read().decode("utf-8"))
    return payload
