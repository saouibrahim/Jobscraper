from hashlib import sha256
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


TRACKING_QUERY_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "ref",
    "source",
    "gh_src",
    "lever-source",
}


def normalize_url(value: str | None) -> str:
    if not value:
        return ""
    stripped = value.strip()
    try:
        parts = urlsplit(stripped)
    except ValueError:
        return stripped.lower().rstrip("/")
    query = urlencode(
        [
            (key, param_value)
            for key, param_value in parse_qsl(parts.query, keep_blank_values=True)
            if key.lower() not in TRACKING_QUERY_PARAMS
        ],
        doseq=True,
    )
    normalized = urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path.rstrip("/"), query, ""))
    return normalized.lower().rstrip("/")


def job_fingerprint(title: str, company: str | None, location: str | None, url: str | None) -> str:
    parts = [
        " ".join(title.lower().split()),
        " ".join((company or "").lower().split()),
        " ".join((location or "").lower().split()),
        normalize_url(url),
    ]
    return sha256("|".join(parts).encode("utf-8")).hexdigest()
