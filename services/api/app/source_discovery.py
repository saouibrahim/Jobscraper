import os
from dataclasses import dataclass

from app.models import (
    JobSourceChoiceRead,
    JobSourceDiscoveryRequest,
    SourceAvailabilityStatus,
    SourceCreate,
    SourceType,
)


@dataclass(frozen=True)
class SourceTemplate:
    id: str
    adapter_id: str
    name: str
    type: SourceType
    url: str
    reason: str
    tags: tuple[str, ...]
    countries: tuple[str, ...] = ()
    regions: tuple[str, ...] = ()
    needs_env: tuple[str, ...] = ()
    recommended: bool = True
    availability: SourceAvailabilityStatus | None = None
    priority: int = 100


OFFICIAL_TEMPLATES = [
    SourceTemplate(
        id="jooble",
        adapter_id="jooble",
        name="Jooble global jobs API",
        type=SourceType.api,
        url="https://jooble.org/api/about",
        reason="Choose Jooble for a broad role-and-location search across international job markets, with results linked back to the published opportunity.",
        tags=("official-api", "partner-api", "global"),
        needs_env=("JOOBLE_API_KEY",),
        priority=30,
    ),
    SourceTemplate(
        id="france_travail",
        adapter_id="france_travail",
        name="France Travail",
        type=SourceType.api,
        url="https://api.francetravail.io/",
        reason="Choose France Travail for official French opportunities, including local employers and roles beyond the major private job boards.",
        tags=("official-api", "france", "public-employment"),
        countries=("france",),
        needs_env=("FRANCE_TRAVAIL_CLIENT_ID", "FRANCE_TRAVAIL_CLIENT_SECRET"),
        priority=10,
    ),
    SourceTemplate(
        id="usajobs",
        adapter_id="usajobs",
        name="USAJOBS API",
        type=SourceType.api,
        url="https://data.usajobs.gov/api/",
        reason="Choose USAJOBS when you want verified US federal government opportunities and public-sector careers.",
        tags=("official-api", "united-states", "public-employment"),
        countries=("united states", "usa", "us"),
        needs_env=("USAJOBS_API_KEY", "USAJOBS_USER_AGENT"),
        priority=10,
    ),
    SourceTemplate(
        id="adzuna",
        adapter_id="adzuna",
        name="Adzuna jobs API",
        type=SourceType.api,
        url="https://api.adzuna.com/",
        reason="Choose Adzuna to search a broader collection of employers while keeping your role and location filters.",
        tags=("official-api", "partner-api", "global"),
        countries=(
            "australia",
            "austria",
            "brazil",
            "canada",
            "france",
            "germany",
            "india",
            "italy",
            "netherlands",
            "new zealand",
            "poland",
            "singapore",
            "south africa",
            "spain",
            "switzerland",
            "united kingdom",
            "uk",
            "united states",
            "usa",
            "us",
        ),
        needs_env=("ADZUNA_APP_ID", "ADZUNA_APP_KEY"),
        priority=20,
    ),
]

FRANCE_COMPANY_TEMPLATES = [
    SourceTemplate(
        id="fr_mistral_lever",
        adapter_id="lever",
        name="Mistral AI careers",
        type=SourceType.ats,
        url="https://api.lever.co/v0/postings/mistral?mode=json",
        reason="Search current roles published directly by Mistral AI, with strong coverage for engineering, AI, security, research, product, and business roles in Paris.",
        tags=("france", "company-careers", "technology", "artificial-intelligence", "public-ats"),
        countries=("france",),
        priority=40,
    ),
    SourceTemplate(
        id="fr_qonto_lever",
        adapter_id="lever",
        name="Qonto careers",
        type=SourceType.ats,
        url="https://api.lever.co/v0/postings/qonto?mode=json",
        reason="Search jobs published directly by Qonto across engineering, operations, compliance, finance, product, and apprenticeship opportunities in France.",
        tags=("france", "company-careers", "fintech", "technology", "public-ats"),
        countries=("france",),
        priority=50,
    ),
    SourceTemplate(
        id="fr_alan_ashby",
        adapter_id="ashby",
        name="Alan careers",
        type=SourceType.ats,
        url="https://api.ashbyhq.com/posting-api/job-board/alan",
        reason="Search current jobs published directly by Alan, including engineering, product, design, operations, healthcare, internship, and remote-friendly roles in France.",
        tags=("france", "company-careers", "healthcare", "technology", "public-ats"),
        countries=("france",),
        priority=60,
    ),
    SourceTemplate(
        id="fr_360learning_lever",
        adapter_id="lever",
        name="360Learning careers",
        type=SourceType.ats,
        url="https://api.lever.co/v0/postings/360learning?mode=json",
        reason="Search jobs published directly by 360Learning, including software, data, sales, customer, and internship roles based in Paris or available remotely in France.",
        tags=("france", "company-careers", "saas", "education-technology", "public-ats"),
        countries=("france",),
        priority=70,
    ),
]

EUROPE_COUNTRIES = {
    "france",
    "united kingdom",
    "uk",
    "germany",
    "netherlands",
    "ireland",
    "spain",
    "portugal",
    "italy",
    "switzerland",
    "belgium",
    "luxembourg",
    "sweden",
    "denmark",
    "finland",
    "poland",
    "czech republic",
    "austria",
}

ASIA_MIDDLE_EAST_COUNTRIES = {
    "singapore",
    "japan",
    "south korea",
    "india",
    "uae",
    "united arab emirates",
    "saudi arabia",
    "qatar",
    "china",
    "hong kong",
    "taiwan",
    "malaysia",
    "thailand",
    "indonesia",
    "vietnam",
    "philippines",
}

US_STATES = {
    "california",
    "new york",
    "washington",
    "texas",
    "massachusetts",
    "illinois",
    "colorado",
    "georgia",
    "florida",
    "north carolina",
    "virginia",
}


def discover_sources(payload: JobSourceDiscoveryRequest) -> list[JobSourceChoiceRead]:
    country = _normalize(payload.country)
    city = _normalize(payload.city or "")
    region = _normalize(payload.region or "")
    macro_region = _macro_region(country, region)
    templates = [
        *_official_templates(country),
        *_market_templates(country, macro_region),
    ]
    priorities = {template.id: template.priority for template in templates}

    choices = []
    seen = set()
    for template in templates:
        if template.id in seen:
            continue
        if template.countries and country not in template.countries:
            continue
        if template.regions and macro_region not in template.regions:
            continue
        seen.add(template.id)
        choices.append(_choice_from_template(template, payload, country, city, region))

    return sorted(
        choices,
        key=lambda item: (
            item.availability_status not in {SourceAvailabilityStatus.available, SourceAvailabilityStatus.requires_api_config_or_available},
            not item.recommended,
            priorities.get(item.id, 999),
        ),
    )


def source_choice_by_id(source_id: str, payload: JobSourceDiscoveryRequest) -> JobSourceChoiceRead | None:
    for source in discover_sources(payload):
        if source.id == source_id:
            return source
    return None


def source_create_from_choice(choice: JobSourceChoiceRead, payload: JobSourceDiscoveryRequest) -> SourceCreate:
    tags = [
        *choice.tags,
        "job-search",
        f"connector:{choice.id}",
        f"adapter:{choice.adapter_id}",
    ]
    tags.extend(_location_tags(payload))
    for keyword in payload.keywords[:6]:
        tags.append(f"keyword:{keyword}")
    if payload.remote_allowed:
        tags.append("remote-allowed")

    return SourceCreate(
        name=choice.name,
        type=choice.type,
        url=choice.url,
        is_active=choice.availability_status
        in {SourceAvailabilityStatus.available, SourceAvailabilityStatus.requires_api_config_or_available},
        cadence_minutes=180,
        tags=list(dict.fromkeys(tags)),
    )


def _choice_from_template(
    template: SourceTemplate,
    payload: JobSourceDiscoveryRequest,
    country: str,
    city: str,
    region: str,
) -> JobSourceChoiceRead:
    configured = all(os.getenv(name) for name in template.needs_env)
    if template.availability is not None:
        availability = template.availability
    elif template.needs_env and configured:
        availability = SourceAvailabilityStatus.available
    elif template.needs_env:
        availability = SourceAvailabilityStatus.requires_configuration
    else:
        availability = SourceAvailabilityStatus.available

    reason = template.reason
    if city and (template.countries or template.regions):
        reason = f"{reason} JobScraper will keep results limited to {payload.city} and matching remote roles."

    return JobSourceChoiceRead(
        id=template.id,
        adapter_id=template.adapter_id,
        name=template.name,
        type=template.type,
        recommended=template.recommended,
        reason=reason,
        country=payload.country,
        city=payload.city,
        region=payload.region,
        availability_status=availability,
        url=template.url,
        tags=list(template.tags),
    )


def _official_templates(country: str) -> list[SourceTemplate]:
    return [
        template
        for template in OFFICIAL_TEMPLATES
        if (not template.countries or country in template.countries)
        and all(os.getenv(name, "").strip() for name in template.needs_env)
    ]


def _market_templates(country: str, macro_region: str) -> list[SourceTemplate]:
    del macro_region
    return [
        template
        for template in FRANCE_COMPANY_TEMPLATES
        if (not template.countries or country in template.countries)
    ]


def _location_tags(payload: JobSourceDiscoveryRequest) -> list[str]:
    tags: list[str] = []
    country = payload.country.strip()
    if country:
        tags.append(f"country:{country}")
    if payload.city:
        tags.append(f"city:{payload.city.strip()}")
    if payload.region:
        tags.append(f"region:{payload.region.strip()}")

    normalized_country = _normalize(country)
    for location in payload.locations:
        parts = [part.strip() for part in location.split(",") if part.strip()]
        if not parts:
            continue
        if len(parts) == 1:
            if _normalize(parts[0]) == normalized_country:
                tags.append(f"country:{parts[0]}")
            continue
        if _normalize(parts[-1]) != normalized_country:
            continue
        tags.append(f"city:{parts[0]}")
        if len(parts) > 2:
            tags.append(f"region:{', '.join(parts[1:-1])}")
        tags.append(f"country:{parts[-1]}")
    return list(dict.fromkeys(tags))


def _macro_region(country: str, region: str) -> str:
    if country in EUROPE_COUNTRIES:
        return "europe"
    if country in {"united states", "usa", "us"} or region in US_STATES:
        return "united-states"
    if country in ASIA_MIDDLE_EAST_COUNTRIES:
        return "asia-middle-east"
    return "global"


def _normalize(value: str) -> str:
    return " ".join(value.strip().lower().replace("-", " ").split())
