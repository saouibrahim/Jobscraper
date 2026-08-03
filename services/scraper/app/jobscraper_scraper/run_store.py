from collections import OrderedDict
from uuid import uuid4

from .models import ScrapeRun, ScrapeRunStatus, ScrapeRequest
from .normalization import normalize_job
from .policy import validate_source_policy
from .scrapling_runner import ScraplingJobRunner
from .observability import capture_exception


class InMemoryScrapeRunStore:
    def __init__(self, max_runs: int = 200) -> None:
        self._runs: OrderedDict[str, ScrapeRun] = OrderedDict()
        self._max_runs = max_runs

    def list(self) -> list[ScrapeRun]:
        return list(reversed(self._runs.values()))

    def get(self, run_id: str) -> ScrapeRun | None:
        return self._runs.get(run_id)

    def run_now(self, request: ScrapeRequest) -> ScrapeRun:
        run = ScrapeRun(
            id=f"run_{uuid4().hex}",
            status=ScrapeRunStatus.RUNNING,
            source=request.source,
            requested_by=request.requested_by,
            tenant_id=request.tenant_id,
        )
        self._save(run)

        try:
            validate_source_policy(request.source.source_type, request.policy)
            preview = ScraplingJobRunner().scrape_preview_result(request)
            raw_jobs = preview.jobs
            normalized_jobs = [normalize_job(job) for job in raw_jobs]
            run.status = ScrapeRunStatus.SUCCEEDED
            run.raw = raw_jobs
            run.normalized = normalized_jobs
            run.fetched_count = preview.fetched_count
            run.raw_count = len(raw_jobs)
            run.normalized_count = len(normalized_jobs)
        except Exception as exc:
            capture_exception(
                exc,
                operation="scrape_run",
                source_type=request.source.source_type.value,
            )
            run.status = ScrapeRunStatus.FAILED
            run.error = str(exc)

        self._save(run)
        return run

    def _save(self, run: ScrapeRun) -> None:
        self._runs[run.id] = run
        self._runs.move_to_end(run.id)
        while len(self._runs) > self._max_runs:
            self._runs.popitem(last=False)
