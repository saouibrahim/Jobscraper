# JobScraper

JobScraper is a powerful job search automation platform: a multi-tenant SaaS product for finding and organizing job listings, managing applications, tracking outreach, and using AI-assisted matching where it saves users time.

The repository currently uses [Scrapling](https://github.com/D4Vinci/Scrapling) as a Git submodule in [scrapling](A:/codeProjects/Jobscraper/scrapling). The application scaffold keeps Scrapling isolated as the scraping engine and wraps it with a production scraper service that can be queued, monitored, and scaled independently.

The current app flow supports location-based source discovery: users enter a country, city/state, and role keywords, choose legal public sources such as ATS boards, career pages, and configured official APIs, then start a progressive scrape run. Listings are saved as each source returns, deduplicated, and scored against the selected/default CV when available.

## What Is Included

- [Commercial SaaS blueprint](A:/codeProjects/Jobscraper/docs/architecture/commercial-saas-blueprint.md)
- [Database schema draft](A:/codeProjects/Jobscraper/docs/architecture/database-schema.sql)
- [API architecture](A:/codeProjects/Jobscraper/docs/architecture/api-architecture.md)
- [Scraping workflow design](A:/codeProjects/Jobscraper/docs/architecture/scraping-workflow.md)
- [Install and run guide](A:/codeProjects/Jobscraper/docs/install-and-run.md)
- [Railway deployment guide](A:/codeProjects/Jobscraper/docs/deployment/railway.md)
- [Supabase MVP setup SQL](A:/codeProjects/Jobscraper/docs/deployment/supabase-mvp-setup.sql)
- [Local infrastructure compose file](A:/codeProjects/Jobscraper/docker-compose.yml)
- [FastAPI API scaffold](A:/codeProjects/Jobscraper/services/api)
- [Scrapling scraper service scaffold](A:/codeProjects/Jobscraper/services/scraper)
- [AI service scaffold](A:/codeProjects/Jobscraper/services/ai)

## Current MVP Workflow

1. Complete CV Studio and Preferences, then open Sources.
2. Click `Find sources` to discover public sources for the saved location and target roles.
3. Select up to three public sources on Free and click `Save sources`.
4. Open Listings and click `Start scraper`. Saving never consumes an ad credit; Free scrape starts may require one rewarded ad.
5. Listings update while the selected sources continue running in the background.
6. Each discovered job is normalized, deduplicated, saved, and displayed with a CV compatibility percentage.

The scraper uses Scrapling static fetching first, escalates to dynamic fetching for incomplete JavaScript-rendered pages, and keeps restricted sources disabled unless an official or customer-authorized path is configured. General source discovery prioritizes regional job sources and configured official APIs. Employer-specific Greenhouse, Lever, Ashby, SmartRecruiters, and Teamtailor feeds are only appropriate when a real company board has been identified; the app no longer presents an ATS vendor's own hiring page as a global job search source.

Official API adapters currently include France Travail, USAJOBS, Adzuna, and
Jooble. Job titles must match the user's target roles and results must match the
requested city, region, country, or an allowed remote location before they are
saved. API-backed sources are omitted from customer source choices until every
required owner credential is configured.

The website and CRM use `next-intl`. Interface language is independent from job
search location, and scraped job content remains in the language published by
the source.

Selectable discovery examples always use real public URLs. The landing-page examples link to real company career sites, and the web health route rechecks each displayed link with a 24-hour cache.

Authenticated app sessions expire after one hour without pointer, keyboard, touch, or scroll activity. Login offers `Remember me`; disabling it keeps the local session in browser-session storage instead of persistent storage.

Free users can replace or reorganize their three saved sources at any time. The three-hour cadence applies to Pro automatic monitoring, not source editing. When rewarded ads are enabled, Free includes three ad-supported scrape starts per rolling 24 hours; one short ad unlocks one manual scrape across all selected sources. Pro runs are ad-free.

## Target Stack

- Frontend: Next.js, TypeScript, Tailwind CSS, shadcn/ui, React Query, Zustand, Framer Motion
- API: FastAPI, REST, GraphQL, JWT validation, WebSockets
- Scraping: Scrapling, Playwright-backed dynamic fetching, Celery workers, RabbitMQ or Redis queues
- Data: PostgreSQL, Redis, OpenSearch, Weaviate or Pinecone, S3-compatible storage
- SaaS: Clerk or Auth0, Stripe, PostHog, Sentry, Prometheus, Grafana
- Infrastructure: Docker, Kubernetes, Terraform, AWS or GCP, Cloudflare, GitHub Actions

## Local Infrastructure

The compose file starts the shared backing services used by the architecture by default:

```powershell
docker compose up -d postgres redis rabbitmq opensearch weaviate minio
```

For Windows-friendly shortcuts, use the developer helper:

```powershell
.\scripts\dev.ps1 infra
.\scripts\dev.ps1 app
.\scripts\dev.ps1 web
.\scripts\dev.ps1 check
```

Equivalent npm scripts are available from the repository root:

```powershell
npm run dev:infra
npm run dev:app
npm run dev:web
npm run check
```

The optional compose profiles are:

- `app`: builds and runs `api` on port `8000`, `scraper` on port `8010`, and `ai` on port `8020`.
- `web`: builds and starts the Next.js app on port `3000`.

The public discovery demo reads real jobs from public ATS feeds and opens
job-detail pages. Vercel checks current demo links daily through the protected
`/api/cron/demo-links` route when `CRON_SECRET` is configured.

Build the Python service images directly with:

```powershell
docker compose --profile app build api scraper ai
```

Build the web image with:

```powershell
docker compose --profile app --profile web build web
```

The scraper image installs Scrapling with the `fetchers` extra by default. To bake browser binaries into that image for dynamic fetching, build with:

```powershell
$env:INSTALL_PLAYWRIGHT_BROWSERS="true"
docker compose --profile app build scraper
```

## Railway Deployment

For the first commercial launch, deploy four Railway services from the same GitHub repository:

- `jobscraper-web` using [apps/web/railway.json](A:/codeProjects/Jobscraper/apps/web/railway.json)
- `jobscraper-api` using [services/api/railway.json](A:/codeProjects/Jobscraper/services/api/railway.json)
- `jobscraper-ai` using [services/ai/railway.json](A:/codeProjects/Jobscraper/services/ai/railway.json)
- `jobscraper-scraper` using [services/scraper/railway.json](A:/codeProjects/Jobscraper/services/scraper/railway.json)

Use repository root `/` for all four services so the Dockerfiles can access shared workspace files and the local `scrapling` folder. Full setup steps and production variables are in [docs/deployment/railway.md](A:/codeProjects/Jobscraper/docs/deployment/railway.md).

## Service Scaffolds

API service:

```powershell
cd services/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Scraper service:

```powershell
cd services/scraper
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install -e ..\..\scrapling
uvicorn app.main:app --reload --port 8010
```

AI service:

```powershell
cd services/ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8020
```
