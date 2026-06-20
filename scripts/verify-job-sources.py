from __future__ import annotations

import os
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))
sys.path.insert(0, str(ROOT / "services" / "scraper" / "app"))

from app.source_catalog import default_source_catalog  # noqa: E402
from jobscraper_scraper.models import ScrapeRequest, SourceConfig, SourceType  # noqa: E402
from jobscraper_scraper.scrapling_runner import ScraplingJobRunner  # noqa: E402


def main() -> int:
    _load_local_env(ROOT / ".env")
    runner = ScraplingJobRunner()
    failures: list[str] = []
    verified = 0

    for source in default_source_catalog():
        if not source.is_active or not _configured(source.required_env):
            continue
        try:
            source_type = SourceType(source.adapter_id)
        except ValueError:
            continue

        request = ScrapeRequest(
            source=SourceConfig(
                source_type=source_type,
                url=source.url,
                metadata={
                    "source_name": source.name,
                    "tags": [],
                },
            ),
            limit=3,
        )
        try:
            jobs = runner.scrape_preview(request)
        except Exception as error:
            failures.append(f"{source.id}: {type(error).__name__}: {error}")
            continue

        valid = [
            job
            for job in jobs
            if job.title and job.apply_url and str(job.apply_url).startswith("http")
        ]
        if not valid:
            failures.append(f"{source.id}: returned no valid job-detail URLs")
            continue

        verified += 1
        print(f"PASS {source.id}: {len(valid)} job(s), sample={valid[0].apply_url}")

    print(f"\nVerified {verified} executable source(s).")
    if failures:
        print("Failures:")
        for failure in failures:
            print(f"- {failure}")
        return 1
    return 0


def _configured(required_env: list[str]) -> bool:
    return all(os.getenv(name, "").strip() for name in required_env)


def _load_local_env(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        cleaned = value.strip().strip("\"'")
        if name.strip() and cleaned:
            os.environ.setdefault(name.strip(), cleaned)


if __name__ == "__main__":
    raise SystemExit(main())
