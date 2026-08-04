"""Phase 5 — is the 99% discard rate the sources, or the filter?

The Stage 0 baseline fetched 181 listings and kept 1. That is either correct
behaviour (remote boards that skew US, queried with a France filter) or a broken
filter. Guessing is not good enough, so this isolates one dimension at a time.

Fetches ONCE per source, then replays the same listings through `_filter_jobs`
under different tag sets. Any collapse is attributable to the dimension added,
not to a different sample or a flaky network.

    python scripts/diagnose-relevance-filter.py
"""

from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "services" / "scraper" / "app"))

from jobscraper_scraper.models import ScrapeRequest, SourceConfig, SourceType  # noqa: E402
from jobscraper_scraper.scrapling_runner import ScraplingJobRunner  # noqa: E402

SOURCES = [
    ("remotive", SourceType.REMOTIVE, "https://remotive.com/api/remote-jobs?limit=100"),
    ("remoteok", SourceType.REMOTEOK, "https://remoteok.com/api"),
    ("jobicy", SourceType.JOBICY, "https://jobicy.com/api/v2/remote-jobs?count=100"),
]

# Each probe adds exactly one thing to the one above it, so a collapse names its
# own cause.
PROBES = [
    ("no filters at all", []),
    ("keyword only: developer", ["keyword:developer"]),
    ("keyword only: engineer", ["keyword:engineer"]),
    ("keyword + remote-allowed", ["keyword:developer", "remote-allowed"]),
    ("keyword + country:France", ["keyword:developer", "country:France"]),
    ("keyword + country:France + remote", ["keyword:developer", "country:France", "remote-allowed"]),
    ("country:France only", ["country:France"]),
    ("country:France + remote-allowed", ["country:France", "remote-allowed"]),
    ("city:Paris only", ["city:Paris"]),
]


def main() -> int:
    runner = ScraplingJobRunner()
    fetched: dict[str, list] = {}

    print("Fetching once per source…")
    for label, source_type, url in SOURCES:
        source = SourceConfig(source_type=source_type, url=url, metadata={"tags": []})
        try:
            result = runner.scrape_preview_result(ScrapeRequest(source=source, limit=100))
            fetched[label] = result.jobs
            print(f"  {label}: {len(result.jobs)} listings")
        except Exception as exc:  # noqa: BLE001
            fetched[label] = []
            print(f"  {label}: FAILED {type(exc).__name__}: {exc}")

    names = [label for label, _, _ in SOURCES]
    width = max(len(p[0]) for p in PROBES) + 2
    header = f"\n{'probe':<{width}}" + "".join(f"{n:>12}" for n in names) + f"{'total':>9}"
    print(header)
    print("-" * len(header))

    for probe_label, tags in PROBES:
        cells = []
        total = 0
        for label, source_type, url in SOURCES:
            jobs = fetched[label]
            if not jobs:
                cells.append("-")
                continue
            source = SourceConfig(source_type=source_type, url=url, metadata={"tags": tags})
            _n, kept = runner._filter_jobs(jobs, source)
            cells.append(f"{len(kept)}/{len(jobs)}")
            total += len(kept)
        print(f"{probe_label:<{width}}" + "".join(f"{c:>12}" for c in cells) + f"{total:>9}")

    print("\nRead it this way: the first row is the ceiling — the filter is a no-op")
    print("with no tags. Any row far below it is caused by the tag that row adds.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
