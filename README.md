# JobScraper

JobScraper is the foundation for an AI-powered job listing CRM: a multi-tenant SaaS platform for aggregating job listings, managing applications, tracking outreach, and powering AI-assisted job matching.

The repository currently uses [Scrapling](https://github.com/D4Vinci/Scrapling) as a Git submodule in [scrapling](A:/codeProjects/Jobscraper/scrapling). The application scaffold keeps Scrapling isolated as the scraping engine and wraps it with a production scraper service that can be queued, monitored, and scaled independently.

## What Is Included

- [Commercial SaaS blueprint](A:/codeProjects/Jobscraper/docs/architecture/commercial-saas-blueprint.md)
- [Database schema draft](A:/codeProjects/Jobscraper/docs/architecture/database-schema.sql)
- [API architecture](A:/codeProjects/Jobscraper/docs/architecture/api-architecture.md)
- [Scraping workflow design](A:/codeProjects/Jobscraper/docs/architecture/scraping-workflow.md)
- [Install and run guide](A:/codeProjects/Jobscraper/docs/install-and-run.md)
- [Local infrastructure compose file](A:/codeProjects/Jobscraper/docker-compose.yml)
- [FastAPI API scaffold](A:/codeProjects/Jobscraper/services/api)
- [Scrapling scraper service scaffold](A:/codeProjects/Jobscraper/services/scraper)
- [AI service scaffold](A:/codeProjects/Jobscraper/services/ai)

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

## Next Build Step

Start with the MVP path in the blueprint: authentication, tenant setup, source management, queue-backed scraping, normalized listings, deduplication, saved searches, and the first CRM pipeline board.
