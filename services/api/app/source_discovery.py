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


OFFICIAL_TEMPLATES = [
    SourceTemplate(
        id="jooble",
        name="Jooble global jobs API",
        type=SourceType.api,
        url="https://jooble.org/api/about",
        reason="Choose Jooble for a broad role-and-location search across international job markets, with results linked back to the published opportunity.",
        tags=("official-api", "partner-api", "global"),
        needs_env=("JOOBLE_API_KEY",),
    ),
    SourceTemplate(
        id="france_travail",
        name="France Travail",
        type=SourceType.api,
        url="https://api.francetravail.io/",
        reason="Choose France Travail for official French opportunities, including local employers and roles beyond the major private job boards.",
        tags=("official-api", "france", "public-employment"),
        countries=("france",),
        needs_env=("FRANCE_TRAVAIL_CLIENT_ID", "FRANCE_TRAVAIL_CLIENT_SECRET"),
    ),
    SourceTemplate(
        id="usajobs",
        name="USAJOBS API",
        type=SourceType.api,
        url="https://data.usajobs.gov/api/",
        reason="Choose USAJOBS when you want verified US federal government opportunities and public-sector careers.",
        tags=("official-api", "united-states", "public-employment"),
        countries=("united states", "usa", "us"),
        needs_env=("USAJOBS_API_KEY", "USAJOBS_USER_AGENT"),
    ),
    SourceTemplate(
        id="adzuna",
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
        recommended=False,
    ),
]

REGIONAL_TEMPLATES = [
    SourceTemplate(
        id="welcome_to_the_jungle",
        name="Welcome to the Jungle",
        type=SourceType.job_board,
        url="https://www.welcometothejungle.com/",
        reason="Choose Welcome to the Jungle for European startup, technology, and company-culture-focused opportunities.",
        tags=("europe", "startup", "job-board"),
        regions=("europe",),
    ),
    SourceTemplate(
        id="apec",
        name="APEC",
        type=SourceType.job_board,
        url="https://www.apec.fr/candidat/recherche-emploi.html",
        reason="Choose APEC for experienced professional, specialist, and management roles in France.",
        tags=("france", "professional", "job-board"),
        countries=("france",),
    ),
    SourceTemplate(
        id="wellfound",
        name="Wellfound public startup jobs",
        type=SourceType.job_board,
        url="https://wellfound.com/jobs",
        reason="Choose Wellfound for startup roles, smaller teams, and early-stage technology companies in global hubs.",
        tags=("startup", "global", "job-board"),
        recommended=False,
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
        *_regional_templates(country, macro_region),
    ]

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
            item.name,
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
        f"adapter:{choice.id}",
        f"country:{payload.country}",
    ]
    if payload.city:
        tags.append(f"city:{payload.city}")
    if payload.region:
        tags.append(f"region:{payload.region}")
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


def _regional_templates(country: str, macro_region: str) -> list[SourceTemplate]:
    return [
        template
        for template in REGIONAL_TEMPLATES
        if (not template.countries or country in template.countries)
        and (not template.regions or macro_region in template.regions)
    ]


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
