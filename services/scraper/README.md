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

Launch coverage uses verified public ATS feeds plus configured APIs for France,
the United Kingdom, and the United States. Optional API credentials include
France Travail, Adzuna, USAJOBS, Reed, and Jooble. The normalization pipeline
classifies French and English work types such as `stage`, `alternance`,
`internship`, `apprenticeship`, `CDI`, and `CDD`.

France Travail publishes a 10 calls/second allowance for the Offres d'emploi
v2 API. JobScraper defaults to 8 calls/second across all scraper replicas,
using Redis for distributed rate limiting, OAuth token reuse, identical-query
caching, and single-flight cache filling. Keep `REDIS_URL` configured in
production so multiple Railway or Kubernetes replicas share the same quota:

```env
FRANCE_TRAVAIL_RATE_LIMIT_PER_SECOND=8
FRANCE_TRAVAIL_CACHE_TTL_SECONDS=120
FRANCE_TRAVAIL_TOKEN_SAFETY_SECONDS=60
FRANCE_TRAVAIL_MAX_RETRIES=3
FRANCE_TRAVAIL_REQUIRE_REDIS=true
FRANCE_TRAVAIL_LOCAL_FALLBACK_RATE_LIMIT_PER_SECOND=1
```

Redis is recommended in production so multiple Railway or Kubernetes replicas
share one quota budget. If `FRANCE_TRAVAIL_REQUIRE_REDIS=true` and Redis is
temporarily unavailable, JobScraper now falls back to a conservative local
rate limit instead of failing the scrape. Keep
`FRANCE_TRAVAIL_LOCAL_FALLBACK_RATE_LIMIT_PER_SECOND=1` until measured traffic
justifies a higher value.
