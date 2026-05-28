# JobScraper API Service

FastAPI service for tenant management, RBAC, job listing APIs, CRM workflows, billing, integrations, and webhook orchestration.

Run locally:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Health endpoints:

- `GET /healthz`
- `GET /readyz`

MVP API surface:

- `GET /v1/me`
- `GET|POST /v1/tenants`, `GET|PATCH /v1/tenants/{tenant_id}`
- `GET|POST /v1/sources`, `GET|PATCH /v1/sources/{source_id}`
- `GET|POST /v1/scrape-runs`, `GET /v1/scrape-runs/{run_id}`
- `GET|POST /v1/jobs`, `GET /v1/jobs/{job_id}`
- `GET|POST /v1/bookmarks`, `DELETE /v1/bookmarks/{bookmark_id}`
- `GET|POST /v1/saved-searches`, `GET|PATCH|DELETE /v1/saved-searches/{search_id}`
- `GET|POST /v1/applications`, `GET|PATCH /v1/applications/{application_id}`, `GET /v1/applications/kanban`
- `GET|POST /v1/resumes`, `GET /v1/resumes/metadata`, `GET|PATCH /v1/resumes/{resume_id}`
- `POST /v1/ai/score`
- `GET /v1/analytics/overview`
- `POST /v1/billing/checkout`

The commercial API design is documented in [api-architecture.md](A:/codeProjects/Jobscraper/docs/architecture/api-architecture.md).
