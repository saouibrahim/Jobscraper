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


ATS_TEMPLATES = [
    SourceTemplate(
        id="greenhouse",
        name="Greenhouse careers",
        type=SourceType.ats,
        url="https://boards-api.greenhouse.io/v1/boards/greenhouse/jobs?content=true",
        reason="Check roles posted directly by Greenhouse, the company behind this widely used hiring platform.",
        tags=("ats", "greenhouse", "public-careers"),
    ),
    SourceTemplate(
        id="lever",
        name="360Learning careers",
        type=SourceType.ats,
        url="https://api.lever.co/v0/postings/360learning?mode=json",
        reason="Check direct openings from 360Learning, including technology, SaaS, European, and remote roles.",
        tags=("ats", "lever", "public-careers"),
    ),
    SourceTemplate(
        id="ashby",
        name="Ashby careers",
        type=SourceType.ats,
        url="https://api.ashbyhq.com/posting-api/job-board/Ashby?includeCompensation=true",
        reason="Check direct openings from Ashby, with useful workplace, location, and compensation details when available.",
        tags=("ats", "ashby", "public-careers"),
    ),
    SourceTemplate(
        id="smartrecruiters",
        name="SmartRecruiters careers",
        type=SourceType.ats,
        url="https://api.smartrecruiters.com/v1/companies/smartrecruiters/postings?limit=100",
        reason="Check direct international openings from SmartRecruiters and its global teams.",
        tags=("ats", "smartrecruiters", "public-careers"),
    ),
    SourceTemplate(
        id="teamtailor",
        name="Teamtailor career pages",
        type=SourceType.ats,
        url="https://career.teamtailor.com/jobs",
        reason="Choose Teamtailor for roles from growing companies that publish openings directly on their own career sites.",
        tags=("ats", "teamtailor", "public-careers"),
    ),
    SourceTemplate(
        id="generic_career_page",
        name="GitHub company careers",
        type=SourceType.company_site,
        url="https://www.github.careers/careers-home",
        reason="Choose company career pages to catch direct employer listings that may not appear on major job boards.",
        tags=("company-site", "generic-careers", "ats-detection"),
    ),
]

ATS_STUBS = [
    ("workday", "Workday public careers"),
    ("recruitee", "Recruitee public postings"),
    ("personio", "Personio public careers"),
    ("bamboohr", "BambooHR public jobs"),
    ("workable", "Workable public jobs"),
    ("icims", "iCIMS public careers"),
    ("successfactors", "SAP SuccessFactors careers"),
    ("oracle_taleo", "Oracle Taleo careers"),
]

OFFICIAL_TEMPLATES = [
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
        reason="Choose Adzuna to widen your search across multiple job markets from one source.",
        tags=("official-api", "partner-api", "global"),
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
    templates = [*ATS_TEMPLATES, *_official_templates(country), *_regional_templates(country, macro_region), *_stub_templates()]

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
        if template.id == "france_travail":
            availability = SourceAvailabilityStatus.requires_api_config_or_available
    else:
        availability = SourceAvailabilityStatus.available

    reason = template.reason
    if payload.keywords:
        reason = f"{reason} Matches your search for {', '.join(payload.keywords[:3])}."
    if city:
        reason = f"{reason} Focused on opportunities around {payload.city}."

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
    return [template for template in OFFICIAL_TEMPLATES if not template.countries or country in template.countries]


def _regional_templates(country: str, macro_region: str) -> list[SourceTemplate]:
    return [
        template
        for template in REGIONAL_TEMPLATES
        if (not template.countries or country in template.countries)
        and (not template.regions or macro_region in template.regions)
    ]


def _stub_templates() -> list[SourceTemplate]:
    provider_urls = {
        "workday": "https://www.workday.com/",
        "recruitee": "https://recruitee.com/",
        "personio": "https://www.personio.com/",
        "bamboohr": "https://www.bamboohr.com/",
        "workable": "https://www.workable.com/",
        "icims": "https://www.icims.com/",
        "successfactors": "https://www.sap.com/products/hcm/recruiting-software.html",
        "oracle_taleo": "https://www.oracle.com/human-capital-management/recruiting/",
    }
    return [
        SourceTemplate(
            id=source_id,
            name=name,
            type=SourceType.ats,
            url=provider_urls[source_id],
            reason="This source is not available in JobScraper yet. It will become selectable after reliability and access checks are complete.",
            tags=("ats", "stub", source_id),
            recommended=False,
            availability=SourceAvailabilityStatus.unavailable,
        )
        for source_id, name in ATS_STUBS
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
