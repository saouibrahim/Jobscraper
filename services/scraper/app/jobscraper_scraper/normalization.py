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
    )


def _clean(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = unescape(value)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = " ".join(cleaned.split())
    return cleaned or None
