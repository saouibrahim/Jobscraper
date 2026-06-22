from hashlib import sha256
from html import unescape
import re

from .models import NormalizedJobListing, RawJobListing
from .deduplication import normalize_url


def normalize_job(raw: RawJobListing) -> NormalizedJobListing:
    title = _clean(raw.title) or "Untitled role"
    company = _clean(raw.company)
    location = _clean(raw.location)
    description = _clean(raw.description)
    employment_type = normalize_employment_type(
        raw.employment_type,
        title,
        description,
        raw.raw,
    )
    source_url = str(raw.source_url)
    apply_url = normalize_url(str(raw.apply_url)) if raw.apply_url else source_url

    fingerprint_input = "|".join(
        [
            raw.source_type.value,
            source_url.lower(),
            title.lower(),
            (company or "").lower(),
            (location or "").lower(),
        ]
    )

    return NormalizedJobListing(
        fingerprint=sha256(fingerprint_input.encode("utf-8")).hexdigest(),
        source_type=raw.source_type,
        source_url=source_url,
        title=title,
        company=company,
        location=location,
        description=description,
        apply_url=apply_url,
        employment_type=employment_type,
    )


def _clean(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = unescape(value)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = " ".join(cleaned.split())
    return cleaned or None


EMPLOYMENT_TYPE_PATTERNS = (
    (
        "apprenticeship",
        (
            r"\balternance\b",
            r"\bapprenti(?:e|s|es)?\b",
            r"\bapprentissage\b",
            r"\bapprentice(?:ship)?\b",
            r"\bwork[- ]study\b",
        ),
    ),
    (
        "internship",
        (
            r"\bstage\b(?!\s+manager\b)",
            r"\bstagiaire\b",
            r"\bintern(?:ship)?\b",
            r"\bgraduate internship\b",
        ),
    ),
    (
        "freelance",
        (
            r"\bfreelance\b",
            r"\bind[eé]pendant(?:e)?\b",
            r"\bself[- ]employed\b",
        ),
    ),
    (
        "fixed_term",
        (
            r"\bcdd\b",
            r"\bfixed[- ]term\b",
            r"\bcontrat [àa] dur[ée]e d[ée]termin[ée]e\b",
        ),
    ),
    (
        "temporary",
        (
            r"\bint[ée]rim\b",
            r"\btemporary\b",
            r"\btemp(?:orary)? contract\b",
        ),
    ),
    (
        "permanent",
        (
            r"\bcdi\b",
            r"\bpermanent\b",
            r"\bcontrat [àa] dur[ée]e ind[ée]termin[ée]e\b",
        ),
    ),
    (
        "part_time",
        (
            r"\btemps partiel\b",
            r"\bpart[- ]time\b",
        ),
    ),
    (
        "full_time",
        (
            r"\btemps plein\b",
            r"\bfull[- ]time\b",
        ),
    ),
    (
        "contract",
        (
            r"\bcontractor\b",
            r"\bcontract\b",
            r"\bmission\b",
        ),
    ),
    (
        "volunteer",
        (
            r"\bb[ée]n[ée]vol(?:e|at)\b",
            r"\bvolunteer\b",
        ),
    ),
)


def normalize_employment_type(
    explicit_value: str | None,
    title: str | None,
    description: str | None,
    raw: dict | None = None,
) -> str:
    raw_values = " ".join(
        str(raw.get(key) or "")
        for key in (
            "contractType",
            "contract_type",
            "jobType",
            "job_type",
            "schedule",
            "employmentType",
            "employment_type",
        )
        if raw
    )
    searchable = " ".join(
        part for part in (explicit_value, title, raw_values, description) if part
    ).casefold()
    searchable = unescape(searchable)
    searchable = re.sub(r"<[^>]+>", " ", searchable)
    searchable = " ".join(searchable.split())
    for employment_type, patterns in EMPLOYMENT_TYPE_PATTERNS:
        if any(re.search(pattern, searchable, flags=re.IGNORECASE) for pattern in patterns):
            return employment_type
    return "unspecified"
