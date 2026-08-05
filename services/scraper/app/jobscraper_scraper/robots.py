"""robots.txt enforcement for HTML sources.

The rule this implements, in the user's words: if the site's robots.txt says no
scraping, do not scrape it; if there is no robots.txt, or it does not disallow
us, go ahead. That is ordinary robots semantics — absent or silent means
permitted — and it is deliberately the *only* automated gate. It is what lets
the catalog be switched on wholesale instead of site by site: sites that do not
want to be crawled exclude themselves, by the mechanism designed for saying so.

Three consequences worth stating plainly.

A missing or unreachable robots.txt is treated as permission. A stricter reading
would fail closed on a 5xx or a timeout, but that would silently disable healthy
sources whenever their host had a bad minute, and it is not what was asked for.

Crawl-delay is honoured, capped at MAX_CRAWL_DELAY_SECONDS. Some robots files
declare delays of a minute or more, which across hundreds of sources would make
a run take hours; the cap keeps a slow site from stalling everything while still
slowing us down for anyone who asks.

The User-Agent is honest and carries a contact URL, so an operator who wants to
block or throttle us can identify us and has somewhere to complain to. Sending a
browser string here would defeat the point of asking permission at all.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser

from .provider_coordination import provider_coordinator

USER_AGENT = os.getenv(
    "JOBSCRAPER_USER_AGENT",
    "JobScraper/1.0 (+https://jobscraper.app/about)",
).strip()

#: robots.txt is cached per host so a run touching many paths on one site, and
#: the next run an hour later, do not refetch it every time.
ROBOTS_CACHE_TTL_SECONDS = 3600

MAX_CRAWL_DELAY_SECONDS = 5.0

FETCH_TIMEOUT_SECONDS = 10

#: Sentinel stored in the cache for "this host has no robots.txt", so a missing
#: file is remembered as cheaply as a present one.
_NO_ROBOTS = "\x00none"


class RobotsDisallowedError(PermissionError):
    """The site's robots.txt refused this fetch.

    A distinct type because it is not a failure: the source behaved correctly and
    so did we. The run records it against that source and carries on, which is
    what makes activating the whole catalog safe — sites that do not want to be
    crawled opt themselves out and simply contribute nothing.
    """


@dataclass(frozen=True)
class RobotsDecision:
    allowed: bool
    crawl_delay: float
    reason: str


def _robots_url(url: str) -> tuple[str, str] | None:
    parts = urlsplit(url)
    if parts.scheme not in {"http", "https"} or not parts.netloc:
        return None
    return parts.netloc, urlunsplit((parts.scheme, parts.netloc, "/robots.txt", "", ""))


def _fetch_robots_text(robots_url: str) -> str:
    """Returns the robots body, or _NO_ROBOTS when the host does not serve one."""

    request = Request(robots_url, headers={"User-Agent": USER_AGENT})
    try:
        with urlopen(request, timeout=FETCH_TIMEOUT_SECONDS) as response:
            status = getattr(response, "status", None) or getattr(response, "code", 200)
            if status and 400 <= status < 600:
                return _NO_ROBOTS
            raw = response.read(512_000)
    except HTTPError:
        # 404 is the common case and means no restrictions. 401/403 on the
        # robots file itself is not a statement about the rest of the site.
        return _NO_ROBOTS
    except (URLError, TimeoutError, OSError, ValueError):
        return _NO_ROBOTS

    try:
        return raw.decode("utf-8", errors="replace")
    except Exception:  # noqa: BLE001 - an undecodable robots file is not a prohibition
        return _NO_ROBOTS


def _cached_robots_text(host: str, robots_url: str) -> str:
    key = f"jobscraper:robots:{host}"
    cached = provider_coordinator.get_text(key)
    if cached is not None:
        return cached

    with provider_coordinator.singleflight(key):
        cached = provider_coordinator.get_text(key)
        if cached is not None:
            return cached
        text = _fetch_robots_text(robots_url)
        provider_coordinator.set_text(key, text, ROBOTS_CACHE_TTL_SECONDS)
        return text


def robots_decision(url: str, *, user_agent: str = USER_AGENT) -> RobotsDecision:
    """Whether `url` may be fetched, and how long to wait first."""

    target = _robots_url(url)
    if target is None:
        # Not an http(s) URL, so robots.txt does not apply to it.
        return RobotsDecision(True, 0.0, "not an http url")

    host, robots_url = target
    text = _cached_robots_text(host, robots_url)
    if text == _NO_ROBOTS:
        return RobotsDecision(True, 0.0, "no robots.txt")

    parser = RobotFileParser()
    try:
        parser.parse(text.splitlines())
    except Exception:  # noqa: BLE001 - a malformed robots file is not a prohibition
        return RobotsDecision(True, 0.0, "unparseable robots.txt")

    try:
        allowed = parser.can_fetch(user_agent, url)
    except Exception:  # noqa: BLE001
        return RobotsDecision(True, 0.0, "robots.txt could not be evaluated")

    delay = 0.0
    try:
        declared = parser.crawl_delay(user_agent)
        if declared is not None:
            delay = min(float(declared), MAX_CRAWL_DELAY_SECONDS)
    except Exception:  # noqa: BLE001
        delay = 0.0

    return RobotsDecision(
        allowed,
        delay,
        "allowed by robots.txt" if allowed else "disallowed by robots.txt",
    )


def wait_for_crawl_delay(decision: RobotsDecision) -> None:
    if decision.crawl_delay > 0:
        time.sleep(decision.crawl_delay)
