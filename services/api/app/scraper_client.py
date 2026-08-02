from typing import Any

import httpx

from app.config import settings
from app.models import SourceRead, SourceType


PUBLIC_FEED_ADAPTERS = {
    "greenhouse",
    "lever",
    "ashby",
    "smartrecruiters",
    "teamtailor",
    "france_travail",
    "usajobs",
    "adzuna",
    "reed",
    "jooble",
    "arbeitnow",
    "remotive",
    "remoteok",
    "jobicy",
    "arbeitsagentur",
    "careerjet",
}


def _scraper_source_type(source: SourceRead) -> str:
    adapter = _adapter_id(source)
    if adapter in PUBLIC_FEED_ADAPTERS:
        return adapter
    url = str(source.url).lower()
    name = source.name.lower()
    if "linkedin." in url or "linkedin" in name:
        return "linkedin"
    if "indeed." in url or "indeed" in name:
        return "indeed"
    if "jobteaser." in url or "jobteaser" in name:
        return "jobteaser"
    if "welcometothejungle" in url or "welcome to the jungle" in name:
        return "welcome_to_the_jungle"
    if "glassdoor." in url or "glassdoor" in name:
        return "glassdoor"
    if "monster." in url or "monster" in name:
        return "monster"
    if source.type == SourceType.company_site or source.type == SourceType.ats:
        return "company_career_page"
    return "custom"


def _adapter_id(source: SourceRead) -> str | None:
    for tag in source.tags:
        normalized = tag.lower().strip()
        if normalized.startswith("adapter:"):
            return normalized.split(":", 1)[1]
    return None


def _fetch_mode(source: SourceRead) -> str:
    tags = {tag.lower() for tag in source.tags}
    if "stealth" in tags:
        return "stealth"
    if _adapter_id(source) in PUBLIC_FEED_ADAPTERS:
        return "static"
    if "dynamic" in tags or source.type in {SourceType.ats, SourceType.company_site}:
        return "dynamic"
    return "static"


def _policy_for_source(source: SourceRead) -> dict[str, Any]:
    source_type = _scraper_source_type(source)
    restricted = source_type in {"linkedin", "glassdoor"}
    tags = {tag.lower().replace("_", "-") for tag in source.tags}
    authorized = bool(tags & {"customer-authorized", "official-api", "partner-feed", "export"})
    return {
        "allowed": True,
        "access_type": "customer_authorized" if restricted else "public",
        "rate_limit_per_hour": max(1, min(60, 60 // max(1, source.cadence_minutes // 60))),
        "requires_admin_ack": restricted,
        "admin_acknowledged": authorized,
        "notes": (
            "Restricted source. Use official APIs, partner feeds, user-authorized exports, "
            "or explicit customer authorization before production scraping."
            if restricted
            else "Public or customer-provided source."
        ),
    }


def _request_for_source(source: SourceRead, limit: int) -> dict[str, Any]:
    return {
        "source": {
            "source_type": _scraper_source_type(source),
            "url": str(source.url),
            "fetch_mode": _fetch_mode(source),
            "metadata": {
                "source_id": source.id,
                "source_name": source.name,
                "tags": source.tags,
            },
        },
        "limit": limit,
        "policy": _policy_for_source(source),
        "tenant_id": source.tenant_id,
    }


async def run_scrape_source(source: SourceRead, limit: int = 25) -> dict[str, Any]:
    url = settings.scraper_url.rstrip("/")
    payload = _request_for_source(source, limit)
    async with httpx.AsyncClient(timeout=90) as client:
        response = await client.post(f"{url}/scrape/runs", json=payload)

    if response.status_code >= 400:
        raise RuntimeError(response.text or f"Scraper request failed with {response.status_code}")

    return response.json()
