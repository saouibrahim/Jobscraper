from dataclasses import dataclass

from .source_registry import registered_adapter_ids


EUROPE_TECH_HUBS = {
    "france": {"paris", "lyon", "nantes", "toulouse", "lille", "bordeaux"},
    "germany": {"berlin", "munich", "hamburg", "frankfurt"},
    "united kingdom": {"london", "manchester", "cambridge", "oxford"},
}


@dataclass(frozen=True)
class DiscoveredSource:
    id: str
    name: str
    source_type: str
    recommended: bool
    reason: str


def discover_source_ids(country: str, city: str | None = None) -> list[str]:
    normalized_country = _normalize(country)
    normalized_city = _normalize(city or "")
    ids = ["greenhouse", "lever", "ashby", "smartrecruiters", "teamtailor", "generic_career_page"]
    if normalized_country == "france":
        ids.append("france_travail")
    if normalized_country in {"united states", "usa", "us"}:
        ids.append("usajobs")
    if normalized_city and normalized_country in EUROPE_TECH_HUBS:
        if normalized_city in EUROPE_TECH_HUBS[normalized_country]:
            return [source_id for source_id in ids if source_id in registered_adapter_ids()]
    return [source_id for source_id in ids if source_id in registered_adapter_ids()]


def _normalize(value: str) -> str:
    return " ".join(value.strip().lower().replace("-", " ").split())
