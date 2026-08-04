"""Phase 5 Stage 0 — measure what a scrape costs today, before anything changes.

Runs real fetches against the no-credential public sources and records, per
source: wall-clock, peak memory, listings fetched, listings surviving the
relevance filter. That last pair is the point — until Stage 1 the fetched number
was destroyed inside the filter, so nobody could see how much a run discards.

Deliberately touches no credentialed source, so it is safe to run from a laptop
and produces the same shape of number as production.

Run from the repository root:

    python scripts/measure-scrape-baseline.py

Note: it inserts services/scraper/app at the FRONT of sys.path. Running from the
repo root otherwise lets the vendored `scrapling/` submodule directory shadow
the installed `scrapling` package, which fails with "No module named
'scrapling.fetchers'". Production is unaffected — its image copies only
services/scraper/app.
"""

from __future__ import annotations

import json
import pathlib
import sys
import time
import tracemalloc

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "services" / "scraper" / "app"))

from jobscraper_scraper.models import ScrapeRequest, SourceConfig, SourceType  # noqa: E402
from jobscraper_scraper.scrapling_runner import ScraplingJobRunner  # noqa: E402

# No API key required. Each entry is (label, source_type, url, tags).
TARGETS = [
    (
        "remotive",
        SourceType.REMOTIVE,
        "https://remotive.com/api/remote-jobs?limit=100",
        ["keyword:developer", "country:France", "remote-allowed"],
    ),
    (
        "remoteok",
        SourceType.REMOTEOK,
        "https://remoteok.com/api",
        ["keyword:developer", "country:France", "remote-allowed"],
    ),
    (
        "jobicy",
        SourceType.JOBICY,
        "https://jobicy.com/api/v2/remote-jobs?count=100",
        ["keyword:developer", "country:France", "remote-allowed"],
    ),
]


def measure(label: str, source_type: SourceType, url: str, tags: list[str]) -> dict:
    source = SourceConfig(source_type=source_type, url=url, metadata={"tags": tags})
    request = ScrapeRequest(source=source, limit=100)
    runner = ScraplingJobRunner()

    tracemalloc.start()
    started = time.perf_counter()
    error = None
    try:
        result = runner.scrape_preview_result(request)
        fetched, kept = result.fetched_count, len(result.jobs)
    except Exception as exc:  # noqa: BLE001 - a failed source is a datapoint
        fetched, kept = 0, 0
        error = f"{type(exc).__name__}: {exc}"
    elapsed = time.perf_counter() - started
    _current, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    return {
        "source": label,
        "seconds": round(elapsed, 2),
        "peak_mb": round(peak / 1_048_576, 1),
        "fetched": fetched,
        "kept": kept,
        "discarded": fetched - kept,
        "error": error,
    }


def main() -> int:
    rows = [measure(*target) for target in TARGETS]

    width = max(len(r["source"]) for r in rows) + 2
    print(f"\n{'source':<{width}}{'secs':>7}{'peak MB':>9}{'fetched':>9}{'kept':>7}{'dropped':>9}")
    print("-" * (width + 41))
    for r in rows:
        print(
            f"{r['source']:<{width}}{r['seconds']:>7}{r['peak_mb']:>9}"
            f"{r['fetched']:>9}{r['kept']:>7}{r['discarded']:>9}"
        )
        if r["error"]:
            print(f"{'':<{width}}  ERROR {r['error']}")

    total_fetched = sum(r["fetched"] for r in rows)
    total_kept = sum(r["kept"] for r in rows)
    print("-" * (width + 41))
    print(f"{'TOTAL':<{width}}{sum(r['seconds'] for r in rows):>7.2f}{'':>9}{total_fetched:>9}{total_kept:>7}{total_fetched - total_kept:>9}")
    if total_fetched:
        print(f"\nDiscard rate: {(total_fetched - total_kept) / total_fetched:.0%} of fetched listings.")

    out = ROOT / "docs" / "plans" / "stage-0-baseline.json"
    out.write_bytes((json.dumps(rows, indent=2) + "\n").encode("utf-8"))
    print(f"Written to {out.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
