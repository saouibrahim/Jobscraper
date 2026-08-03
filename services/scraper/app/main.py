from fastapi import FastAPI, HTTPException

from .jobscraper_scraper.models import ScrapePreviewResponse, ScrapeRequest, ScrapeRun, ScrapeRunList
from .jobscraper_scraper.normalization import normalize_job
from .jobscraper_scraper.policy import SourcePolicyError, validate_source_policy
from .jobscraper_scraper.run_store import InMemoryScrapeRunStore
from .jobscraper_scraper.scrapling_runner import ScraplingJobRunner
from .jobscraper_scraper.observability import init_sentry

init_sentry()

app = FastAPI(
    title="JobScraper Scraper Service",
    version="0.1.0",
    description="Scrapling-backed scraping service for JobScraper.",
)
run_store = InMemoryScrapeRunStore()


@app.get("/healthz", tags=["system"])
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/scrape/preview", response_model=ScrapePreviewResponse, tags=["scraping"])
async def scrape_preview(request: ScrapeRequest) -> ScrapePreviewResponse:
    try:
        validate_source_policy(request.source.source_type, request.policy)
    except SourcePolicyError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    runner = ScraplingJobRunner()
    preview = runner.scrape_preview_result(request)
    normalized_jobs = [normalize_job(job) for job in preview.jobs]
    return ScrapePreviewResponse(
        raw=preview.jobs,
        normalized=normalized_jobs,
        fetched_count=preview.fetched_count,
    )


@app.post("/scrape/runs", response_model=ScrapeRun, tags=["scraping"])
async def create_scrape_run(request: ScrapeRequest) -> ScrapeRun:
    return run_store.run_now(request)


@app.get("/scrape/runs", response_model=ScrapeRunList, tags=["scraping"])
async def list_scrape_runs() -> ScrapeRunList:
    return ScrapeRunList(runs=run_store.list())


@app.get("/scrape/runs/{run_id}", response_model=ScrapeRun, tags=["scraping"])
async def get_scrape_run(run_id: str) -> ScrapeRun:
    run = run_store.get(run_id)
    if run is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Scrape run not found")
    return run
