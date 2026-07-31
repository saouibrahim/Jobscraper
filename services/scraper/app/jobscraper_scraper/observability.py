import os
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

FILTERED = "[Filtered]"
SENSITIVE_KEYS = (
    "authorization",
    "cookie",
    "password",
    "secret",
    "token",
    "api_key",
    "apikey",
    "client_secret",
    "resume",
    "cv_text",
    "document_text",
    "file_content",
    "cover_letter",
)
SENSITIVE_QUERY_KEYS = {
    "token",
    "access_token",
    "api_key",
    "apikey",
    "app_id",
    "app_key",
    "client_id",
    "client_secret",
    "key",
    "signature",
}


def init_sentry() -> bool:
    dsn = os.getenv("SENTRY_DSN", "").strip()
    if not dsn:
        return False

    import sentry_sdk

    sentry_sdk.init(
        dsn=dsn,
        environment=os.getenv("SENTRY_ENVIRONMENT") or os.getenv("ENVIRONMENT") or "production",
        release=os.getenv("SENTRY_RELEASE")
        or os.getenv("SOURCE_COMMIT")
        or os.getenv("RAILWAY_GIT_COMMIT_SHA"),
        send_default_pii=False,
        traces_sample_rate=_sample_rate(0.05),
        enable_logs=False,
        include_local_variables=False,
        max_request_body_size="never",
        max_breadcrumbs=40,
        before_send=_before_send,
        before_send_transaction=_before_send,
        before_breadcrumb=_before_breadcrumb,
    )
    sentry_sdk.set_tag("service", "jobscraper-scraper")
    return True


def capture_exception(error: BaseException, **tags: str) -> None:
    if not os.getenv("SENTRY_DSN", "").strip():
        return
    import sentry_sdk

    with sentry_sdk.new_scope() as scope:
        for key, value in tags.items():
            scope.set_tag(key, value)
        sentry_sdk.capture_exception(error)


def _before_send(event: dict[str, Any], _hint: dict[str, Any]) -> dict[str, Any]:
    return _scrub(event)


def _before_breadcrumb(
    breadcrumb: dict[str, Any],
    _hint: dict[str, Any],
) -> dict[str, Any]:
    return _scrub(breadcrumb)


def _scrub(value: Any, key: str = "") -> Any:
    if _sensitive_key(key):
        return FILTERED
    if isinstance(value, str):
        return _sanitize_url(value) if "url" in key.lower() else value
    if isinstance(value, list):
        return [_scrub(item) for item in value]
    if isinstance(value, tuple):
        return tuple(_scrub(item) for item in value)
    if isinstance(value, dict):
        return {nested_key: _scrub(nested_value, str(nested_key)) for nested_key, nested_value in value.items()}
    return value


def _sensitive_key(key: str) -> bool:
    normalized = key.lower().replace("-", "_")
    return any(candidate in normalized for candidate in SENSITIVE_KEYS)


def _sanitize_url(value: str) -> str:
    try:
        parts = urlsplit(value)
        if not parts.scheme or not parts.netloc:
            return value
        query = urlencode(
            [
                (key, FILTERED if key.lower() in SENSITIVE_QUERY_KEYS else item)
                for key, item in parse_qsl(parts.query, keep_blank_values=True)
            ]
        )
        return urlunsplit((parts.scheme, parts.netloc, parts.path, query, parts.fragment))
    except ValueError:
        return value


def _sample_rate(default: float) -> float:
    try:
        value = float(os.getenv("SENTRY_TRACES_SAMPLE_RATE", str(default)))
    except ValueError:
        return default
    return min(1.0, max(0.0, value))
