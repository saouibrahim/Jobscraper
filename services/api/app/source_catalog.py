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


def default_source_catalog() -> list[SourceCatalogRead]:
    now = datetime.now(timezone.utc)
    return [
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
            "adzuna_france",
            "Adzuna France",
            "adzuna",
            SourceType.api,
            "https://api.adzuna.com/",
            20,
            ["country:france", "partner-api", "aggregator"],
            ["ADZUNA_APP_ID", "ADZUNA_APP_KEY"],
            now,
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


def matching_catalog_sources(
    catalog: list[SourceCatalogRead],
    preferences: JobSearchPreferences,
) -> list[SourceCatalogRead]:
    targets = _target_markets(preferences.target_locations)
    matched = [
        source
        for source in catalog
        if source.is_active
        and _configured(source)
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
) -> SourceCatalogRead:
    return SourceCatalogRead(
        id=source_id,
        name=name,
        adapter_id=adapter_id,
        type=source_type,
        url=url,
        is_active=True,
        priority=priority,
        cadence_minutes=180,
        tags=tags,
        required_env=required_env,
        created_at=now,
        updated_at=now,
    )


def _configured(source: SourceCatalogRead) -> bool:
    return all(os.getenv(name, "").strip() for name in source.required_env)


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
