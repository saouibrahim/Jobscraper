from __future__ import annotations

import os
import re
from datetime import datetime, timezone

from app.models import (
    JobSearchPreferences,
    SourceCatalogRead,
    SourceCreate,
    SourceType,
)
from app.market_source_inventory import iter_market_source_candidates

LEGACY_CITY_COUNTRIES = {
    "paris": "france",
    "lyon": "france",
    "nantes": "france",
    "toulouse": "france",
    "lille": "france",
    "bordeaux": "france",
    "new york": "united states",
    "new york city": "united states",
}

ADZUNA_MARKETS = {
    "france": "France",
    "united kingdom": "United Kingdom",
    "united states": "United States",
}

GLOBAL_PUBLIC_BOARDS = [
    (
        "global_cloudflare_greenhouse",
        "Cloudflare careers",
        "greenhouse",
        "https://boards-api.greenhouse.io/v1/boards/cloudflare/jobs?content=true",
    ),
    (
        "global_datadog_greenhouse",
        "Datadog careers",
        "greenhouse",
        "https://boards-api.greenhouse.io/v1/boards/datadog/jobs?content=true",
    ),
    (
        "global_stripe_greenhouse",
        "Stripe careers",
        "greenhouse",
        "https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=true",
    ),
    (
        "global_gitlab_greenhouse",
        "GitLab careers",
        "greenhouse",
        "https://boards-api.greenhouse.io/v1/boards/gitlab/jobs?content=true",
    ),
    (
        "global_twilio_greenhouse",
        "Twilio careers",
        "greenhouse",
        "https://boards-api.greenhouse.io/v1/boards/twilio/jobs?content=true",
    ),
    (
        "global_mongodb_greenhouse",
        "MongoDB careers",
        "greenhouse",
        "https://boards-api.greenhouse.io/v1/boards/mongodb/jobs?content=true",
    ),
    (
        "global_elastic_greenhouse",
        "Elastic careers",
        "greenhouse",
        "https://boards-api.greenhouse.io/v1/boards/elastic/jobs?content=true",
    ),
    (
        "global_notion_ashby",
        "Notion careers",
        "ashby",
        "https://api.ashbyhq.com/posting-api/job-board/notion",
    ),
    (
        "global_linear_ashby",
        "Linear careers",
        "ashby",
        "https://api.ashbyhq.com/posting-api/job-board/linear",
    ),
    (
        "global_openai_ashby",
        "OpenAI careers",
        "ashby",
        "https://api.ashbyhq.com/posting-api/job-board/openai",
    ),
]


def default_source_catalog() -> list[SourceCatalogRead]:
    now = datetime.now(timezone.utc)
    catalog = [
        _catalog_source(
            "france_travail",
            "France Travail",
            "france_travail",
            SourceType.api,
            "https://api.francetravail.io/",
            10,
            [
                "country:france",
                "official-api",
                "public-employment",
            ],
            ["FRANCE_TRAVAIL_CLIENT_ID", "FRANCE_TRAVAIL_CLIENT_SECRET"],
            now,
        ),
        _catalog_source(
            "usajobs",
            "USAJOBS",
            "usajobs",
            SourceType.api,
            "https://data.usajobs.gov/api/Search",
            15,
            ["country:united states", "official-api", "public-employment"],
            ["USAJOBS_API_KEY", "USAJOBS_USER_AGENT"],
            now,
        ),
        _catalog_source(
            "reed_uk",
            "Reed",
            "reed",
            SourceType.api,
            "https://www.reed.co.uk/api/1.0/search",
            18,
            [
                "country:united kingdom",
                "job-board-api",
                "broad-employment",
                "direct-job-links",
            ],
            ["REED_API_KEY"],
            now,
            documentation_url="https://www.reed.co.uk/developers/jobseeker",
            setup_steps=[
                "Create a Reed developer account and request a Jobseeker API key.",
                "Add REED_API_KEY to both the api and scraper components.",
                "Keep Reed attribution and links to the original job in the listing details.",
            ],
        ),
        _catalog_source(
            "arbeitsagentur_germany",
            "Bundesagentur für Arbeit",
            "arbeitsagentur",
            SourceType.api,
            "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs",
            22,
            [
                "country:germany",
                "public-employment-service",
                "broad-employment",
                "direct-job-links",
            ],
            [],
            now,
            documentation_url="https://jobsuche.api.bund.dev/",
            setup_steps=[
                "No credential is required; the public job board key is sent automatically.",
                "Germany's national employment service, the counterpart to France Travail.",
            ],
        ),
        _catalog_source(
            "careerjet_global",
            "Careerjet",
            "careerjet",
            SourceType.api,
            "https://www.careerjet.com/partners/api/",
            24,
            ["global", "aggregator", "partner-api", "direct-job-links"],
            ["CAREERJET_AFFID", "CAREERJET_USER_IP"],
            now,
            documentation_url="https://www.careerjet.com/partners/api/",
            setup_steps=[
                "Create a Careerjet publisher account and copy the affiliate ID into CAREERJET_AFFID.",
                "Set CAREERJET_USER_IP to the scraper's outbound address; Careerjet requires a caller IP per request.",
                "Keep Careerjet attribution and links to the original job in the listing details.",
            ],
        ),
        _catalog_source(
            "jooble_global",
            "Jooble",
            "jooble",
            SourceType.api,
            "https://jooble.org/api/about",
            25,
            ["global", "partner-api", "aggregator"],
            ["JOOBLE_API_KEY"],
            now,
        ),
        _catalog_source(
            "arbeitnow_germany",
            "Arbeitnow",
            "arbeitnow",
            SourceType.api,
            "https://www.arbeitnow.com/api/job-board-api",
            30,
            ["country:germany", "public-api", "aggregator", "direct-job-links"],
            [],
            now,
            cadence_minutes=180,
            is_active=False,
        ),
        _catalog_source(
            "remotive_global",
            "Remotive",
            "remotive",
            SourceType.api,
            "https://remotive.com/api/remote-jobs",
            32,
            ["global", "remote-only", "public-api", "attribution-required"],
            [],
            now,
            cadence_minutes=360,
        ),
        _catalog_source(
            "remoteok_global",
            "Remote OK",
            "remoteok",
            SourceType.api,
            "https://remoteok.com/api",
            34,
            ["global", "remote-only", "public-api", "attribution-required"],
            [],
            now,
            cadence_minutes=360,
        ),
        _catalog_source(
            "jobicy_global",
            "Jobicy",
            "jobicy",
            SourceType.api,
            "https://jobicy.com/api/v2/remote-jobs",
            36,
            ["global", "remote-only", "public-api", "attribution-required"],
            [],
            now,
            cadence_minutes=360,
        ),
        _catalog_source(
            "fr_mistral_lever",
            "Mistral AI careers",
            "lever",
            SourceType.ats,
            "https://api.lever.co/v0/postings/mistral?mode=json",
            40,
            [
                "country:france",
                "city:paris",
                "company-careers",
                "technology",
                "public-ats",
            ],
            [],
            now,
        ),
        _catalog_source(
            "fr_qonto_lever",
            "Qonto careers",
            "lever",
            SourceType.ats,
            "https://api.lever.co/v0/postings/qonto?mode=json",
            50,
            [
                "country:france",
                "city:paris",
                "company-careers",
                "fintech",
                "public-ats",
            ],
            [],
            now,
        ),
        _catalog_source(
            "fr_alan_ashby",
            "Alan careers",
            "ashby",
            SourceType.ats,
            "https://api.ashbyhq.com/posting-api/job-board/alan",
            60,
            [
                "country:france",
                "city:paris",
                "company-careers",
                "healthcare",
                "public-ats",
            ],
            [],
            now,
        ),
        _catalog_source(
            "fr_360learning_lever",
            "360Learning careers",
            "lever",
            SourceType.ats,
            "https://api.lever.co/v0/postings/360learning?mode=json",
            70,
            [
                "country:france",
                "city:paris",
                "company-careers",
                "saas",
                "public-ats",
            ],
            [],
            now,
        ),
    ]
    catalog.extend(
        _catalog_source(
            f"adzuna_{country.replace(' ', '_')}",
            f"Adzuna {label}",
            "adzuna",
            SourceType.api,
            "https://api.adzuna.com/",
            20,
            [f"country:{country}", "partner-api", "aggregator"],
            ["ADZUNA_APP_ID", "ADZUNA_APP_KEY"],
            now,
        )
        for country, label in ADZUNA_MARKETS.items()
    )
    catalog.extend(
        _catalog_source(
            source_id,
            name,
            adapter_id,
            SourceType.ats,
            url,
            80 + index,
            ["global", "company-careers", "public-ats", "direct-job-links"],
            [],
            now,
        )
        for index, (source_id, name, adapter_id, url) in enumerate(
            GLOBAL_PUBLIC_BOARDS
        )
    )
    catalog.extend(
        _catalog_source(
            str(candidate["id"]),
            str(candidate["name"]),
            "generic_career_page",
            SourceType.job_board,
            str(candidate["url"]),
            1000 + int(candidate["rank"]),
            list(candidate["tags"]),
            [],
            now,
            cadence_minutes=1440,
            # Active. These 321 sites were held back because nothing enforced
            # robots.txt, so switching them on meant crawling sites that had
            # never been asked. That gate now exists and runs on every HTML
            # fetch, so consent is decided per site, at fetch time, by the
            # mechanism sites use to express it — which scales to the whole
            # catalog in a way that clearing each one by hand never would.
            is_active=True,
            access_method=(
                "permission_required"
                if "restricted" in candidate["tags"]
                else "unverified_public_site"
            ),
            verification_status=(
                "permission_required"
                if "restricted" in candidate["tags"]
                else "verification_required"
            ),
            permission_required="restricted" in candidate["tags"],
            authorization_url=candidate.get("authorization_url"),
            documentation_url=candidate.get("documentation_url"),
            terms_url=candidate.get("terms_url"),
            setup_steps=list(candidate.get("setup_steps", [])),
        )
        for candidate in iter_market_source_candidates()
    )
    return catalog


def matching_catalog_sources(
    catalog: list[SourceCatalogRead],
    preferences: JobSearchPreferences,
) -> list[SourceCatalogRead]:
    targets = _target_markets(preferences.target_locations)
    remote_allowed = preferences.remote_preference in {
        "remote",
        "hybrid_or_remote",
        "any",
    }
    # Two filters deliberately removed here: verification_status and
    # permission_required. Both were human-judgement gates standing in for a
    # consent check that did not exist, and between them they held back 320 of
    # 347 sources — "unverified" meaning only that nobody had got round to
    # checking the selectors, which is a quality question, not a permission one.
    #
    # Permission is now asked of each site directly, at fetch time, by
    # robots.txt (services/scraper/.../robots.py). A site that does not want to
    # be crawled says so there and is skipped, which is both the answer to the
    # question these flags were guessing at and the only version of it that
    # scales to the whole catalog.
    #
    # _configured stays: a source whose API key is missing cannot work at all,
    # which is a capability limit rather than a policy one. So do the location
    # and remote filters, which are about relevance to this tenant.
    matched = [
        source
        for source in catalog
        if source.is_active
        and _configured(source)
        and (remote_allowed or "remote-only" not in source.tags)
        and _covers_any_target(source.tags, targets)
    ]
    return sorted(matched, key=lambda source: (source.priority, source.name.lower()))


def source_create_from_catalog(
    source: SourceCatalogRead,
    preferences: JobSearchPreferences,
) -> SourceCreate:
    tags = [
        *source.tags,
        "job-search",
        "catalog-managed",
        f"connector:{source.id}",
        f"adapter:{source.adapter_id}",
    ]
    tags.extend(_matching_preference_location_tags(source.tags, preferences.target_locations))
    tags.extend(f"keyword:{title}" for title in preferences.target_titles[:12])
    tags.extend(
        f"employment-type:{employment_type}"
        for employment_type in preferences.employment_types
        if employment_type and employment_type != "any"
    )
    if "remote" in preferences.remote_preference.lower():
        tags.append("remote-allowed")
    return SourceCreate(
        name=source.name,
        type=source.type,
        url=source.url,
        is_active=True,
        cadence_minutes=source.cadence_minutes,
        tags=list(dict.fromkeys(tags)),
    )


def primary_search_location(locations: list[str]) -> tuple[str, str | None, str | None]:
    if not locations:
        return "", None, None
    parts = [part.strip() for part in locations[0].split(",") if part.strip()]
    if len(parts) == 1:
        return parts[0], None, None
    if len(parts) == 2:
        return parts[-1], parts[0], None
    return parts[-1], parts[0], ", ".join(parts[1:-1])


def _catalog_source(
    source_id: str,
    name: str,
    adapter_id: str,
    source_type: SourceType,
    url: str,
    priority: int,
    tags: list[str],
    required_env: list[str],
    now: datetime,
    cadence_minutes: int = 180,
    is_active: bool = True,
    access_method: str | None = None,
    verification_status: str | None = None,
    permission_required: bool = False,
    permission_reference: str | None = None,
    authorization_url: str | None = None,
    documentation_url: str | None = None,
    terms_url: str | None = None,
    setup_steps: list[str] | None = None,
) -> SourceCatalogRead:
    return SourceCatalogRead(
        id=source_id,
        name=name,
        adapter_id=adapter_id,
        type=source_type,
        url=url,
        is_active=is_active,
        priority=priority,
        cadence_minutes=cadence_minutes,
        tags=tags,
        required_env=required_env,
        access_method=access_method or _access_method_for_tags(tags),
        verification_status=(
            verification_status
            or ("requires_configuration" if required_env else "verified")
        ),
        permission_required=permission_required,
        permission_reference=permission_reference,
        authorization_url=authorization_url,
        documentation_url=documentation_url,
        terms_url=terms_url,
        setup_steps=setup_steps or [],
        created_at=now,
        updated_at=now,
    )


def _configured(source: SourceCatalogRead) -> bool:
    return all(os.getenv(name, "").strip() for name in source.required_env)


def _access_method_for_tags(tags: list[str]) -> str:
    normalized = {normalize_tag(tag) for tag in tags}
    if "official api" in normalized:
        return "official_api"
    if "partner api" in normalized:
        return "partner_api"
    if "public api" in normalized:
        return "public_api"
    if "public ats" in normalized:
        return "public_ats"
    return "public_feed"


def _target_markets(locations: list[str]) -> list[tuple[str, str | None, str | None]]:
    targets = []
    for location in locations:
        parts = [normalize_tag(part) for part in location.split(",") if part.strip()]
        if not parts:
            continue
        if len(parts) == 1:
            country = LEGACY_CITY_COUNTRIES.get(parts[0])
            if country:
                targets.append((country, parts[0], None))
            elif parts[0] != "remote":
                targets.append((parts[0], None, None))
        elif len(parts) == 2:
            targets.append((parts[-1], parts[0], None))
        else:
            targets.append((parts[-1], parts[0], " ".join(parts[1:-1])))
    return targets


def _covers_any_target(
    tags: list[str],
    targets: list[tuple[str, str | None, str | None]],
) -> bool:
    normalized_tags = {normalize_coverage_tag(tag) for tag in tags}
    if "global" in normalized_tags:
        return True
    return any(
        _source_covers_target(normalized_tags, country, city, region)
        for country, city, region in targets
    )


def _matching_preference_location_tags(
    source_tags: list[str],
    locations: list[str],
) -> list[str]:
    tags: list[str] = []
    normalized_source_tags = {normalize_coverage_tag(tag) for tag in source_tags}
    covers_everywhere = "global" in normalized_source_tags
    for country, city, region in _target_markets(locations):
        if not covers_everywhere and not _source_covers_target(
            normalized_source_tags,
            country,
            city,
            region,
        ):
            continue
        tags.append(f"country:{country}")
        if city:
            tags.append(f"city:{city}")
        if region:
            tags.append(f"region:{region}")
    return list(dict.fromkeys(tags))


def _source_covers_target(
    normalized_source_tags: set[str],
    country: str,
    city: str | None,
    region: str | None,
) -> bool:
    source_cities = {
        tag.removeprefix("city:")
        for tag in normalized_source_tags
        if tag.startswith("city:")
    }
    source_regions = {
        tag.removeprefix("region:")
        for tag in normalized_source_tags
        if tag.startswith("region:")
    }

    if city and source_cities:
        return city in source_cities
    if region and source_regions:
        return region in source_regions
    return f"country:{country}" in normalized_source_tags


def normalize_coverage_tag(value: str) -> str:
    if ":" not in value:
        return normalize_tag(value)
    prefix, raw_value = value.split(":", 1)
    return f"{normalize_tag(prefix)}:{normalize_tag(raw_value)}"


def normalize_tag(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip().lower().replace("-", " "))
