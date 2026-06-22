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
    skipped_configuration = 0

    for source in default_source_catalog():
        if not source.is_active:
            continue
        missing_env = _missing_configuration(source.required_env)
        if missing_env:
            skipped_configuration += 1
            print(f"SKIP {source.id}: missing {', '.join(missing_env)}")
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
                    "tags": _verification_tags(source.adapter_id, source.tags),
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
    if skipped_configuration:
        print(
            f"Skipped {skipped_configuration} source(s) that need owner credentials."
        )
    if failures:
        print("Failures:")
        for failure in failures:
            print(f"- {failure}")
        return 1
    return 0


def _missing_configuration(required_env: list[str]) -> list[str]:
    return [name for name in required_env if not os.getenv(name, "").strip()]


def _verification_tags(adapter_id: str, source_tags: list[str]) -> list[str]:
    """Keep only routing metadata required to call a provider.

    Connector verification checks transport, parsing, and direct job URLs.
    User-role and location relevance are covered separately by unit tests and
    must not make a healthy source look unavailable.
    """
    if adapter_id != "adzuna":
        return []
    return [
        tag
        for tag in source_tags
        if tag.strip().lower().startswith("country:")
    ][:1]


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
