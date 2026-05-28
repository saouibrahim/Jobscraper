# JobScraper Scraper Service

The scraper service wraps the existing [Scrapling submodule](A:/codeProjects/Jobscraper/scrapling) with a stable internal contract for source adapters, queue workers, normalization, deduplication, and scrape progress events.

Run locally:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install -e ..\..\scrapling
uvicorn app.main:app --reload --port 8010
```

Preview endpoint:

- `POST /scrape/preview`

The preview path is intentionally small. Production scraping should call the same runner from queue workers with per-source policy checks, retries, and persisted run state.
