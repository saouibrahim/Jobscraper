"""Probe HTML-scrape candidates for permission, reachability and yield.

Answers three questions per site, in the order that matters:

1. Does robots.txt permit an automated fetch of the jobs path?
2. Does a plain request get through, or is there bot protection in front?
3. Does the returned HTML actually contain job-card markup, or is it a shell
   that needs JavaScript?

A site has to pass all three before it is worth activating. Run it with no
arguments to probe every non-restricted candidate.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.market_source_inventory import iter_market_source_candidates  # noqa: E402

USER_AGENT = "JobScraperBot/1.0 (+https://www.jobscraper.app/robots)"
TIMEOUT = 12
WORKERS = 16

# The same families the generic card extractor looks for.
CARD_MARKERS = [
    r"class=\"[^\"]*job-card",
    r"class=\"[^\"]*jobCard",
    r"data-job-id",
    r"data-testid=\"[^\"]*job",
    r"class=\"[^\"]*posting",
    r"class=\"[^\"]*vacancy",
    r"href=\"[^\"]*/jobs?/",
    r"href=\"[^\"]*/offre",
    r"href=\"[^\"]*/emploi",
]

BOT_WALL_MARKERS = [
    "just a moment",
    "enable javascript",
    "cf-browser-verification",
    "datadome",
    "px-captcha",
    "are you a robot",
    "access denied",
]


def robots_allows(url: str) -> tuple[bool | None, str]:
    parts = urlsplit(url)
    robots_url = f"{parts.scheme}://{parts.netloc}/robots.txt"
    parser = RobotFileParser()
    parser.set_url(robots_url)
    try:
        parser.read()
    except Exception as exc:  # unreachable robots.txt is not consent
        return None, f"unreadable ({type(exc).__name__})"
    allowed = parser.can_fetch(USER_AGENT, url)
    return allowed, "allow" if allowed else "disallow"


def fetch(url: str) -> tuple[int | str, str]:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            return response.status, response.read(400_000).decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        return exc.code, ""
    except Exception as exc:
        return type(exc).__name__, ""


def analyse(html: str) -> tuple[int, bool]:
    lowered = html.lower()
    walled = any(marker in lowered for marker in BOT_WALL_MARKERS)
    hits = sum(len(re.findall(pattern, html, re.IGNORECASE)) for pattern in CARD_MARKERS)
    return hits, walled


def main() -> int:
    candidates = [
        candidate
        for candidate in iter_market_source_candidates()
        if "restricted" not in candidate["tags"]
    ]
    seen: set[str] = set()
    unique = []
    for candidate in candidates:
        if candidate["url"] in seen:
            continue
        seen.add(str(candidate["url"]))
        unique.append(candidate)

    print(f"Probing {len(unique)} unique non-restricted candidates\n")
    print(f"{'site':34} {'robots':10} {'http':8} {'cards':>6}  verdict")
    print("-" * 78)

    def probe(candidate):
        url = str(candidate["url"])
        allowed, robots_note = robots_allows(url)
        if allowed is False:
            return candidate["name"], url, robots_note, "-", 0, "SKIP robots"
        status, html = fetch(url)
        hits, walled = analyse(html)
        if walled:
            verdict = "BLOCKED bot wall"
        elif status != 200:
            verdict = f"UNREACHABLE {status}"
        elif hits >= 5:
            verdict = "CANDIDATE"
        else:
            verdict = "NO CARDS (needs JS?)"
        return candidate["name"], url, robots_note, str(status), hits, verdict

    passing = []
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        for name, url, robots_note, status, hits, verdict in pool.map(probe, unique):
            print(f"{name[:33]:34} {robots_note:10} {status:8} {hits:>6}  {verdict}", flush=True)
            if verdict == "CANDIDATE":
                passing.append((name, url, hits))

    print(f"\n{len(passing)} site(s) worth activating:")
    for name, url, hits in sorted(passing, key=lambda row: -row[2]):
        print(f"  {hits:>4} card markers  {name} — {url}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
