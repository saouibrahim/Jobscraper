# JobScraper Development Plan

## Local Tools To Install

Required:

- Git
- Docker Desktop
- Node.js 20 LTS or newer
- pnpm 9 or newer
- Python 3.12 or newer
- PowerShell 7 or Windows PowerShell

Recommended:

- VS Code or Cursor
- GitHub CLI
- `uv` for Python virtual environments
- Postman, Insomnia, or Bruno for API testing

Cloud and SaaS accounts for later phases:

- Clerk or Auth0 for authentication
- Stripe for billing
- Sentry for errors
- PostHog for product analytics
- AWS or GCP for production infrastructure
- OpenAI or another model provider for AI features

## Local Backing Services

Docker Compose runs:

- PostgreSQL with pgvector
- Redis
- RabbitMQ
- OpenSearch
- Weaviate
- MinIO

```powershell
cd A:\codeProjects\Jobscraper
docker compose up -d postgres redis rabbitmq opensearch weaviate minio
```

## Build Order

### Phase 1: Running MVP Spine

Goal: create the smallest end-to-end loop.

```text
Create source -> run scraper -> normalize jobs -> view jobs -> bookmark -> move application card
```

Build in order:

1. Dockerized API and scraper services.
2. FastAPI core models and in-memory repositories.
3. Source and scrape-run endpoints.
4. Scrapling-backed scraper run endpoint.
5. Next.js dashboard shell.
6. Listings table, source manager, and kanban board.

### Phase 2: Persistence

Depends on Phase 1 API shapes.

1. Add SQLAlchemy or SQLModel.
2. Add Alembic migrations.
3. Move tenants, sources, jobs, saved searches, bookmarks, applications, and audit logs to PostgreSQL.
4. Add seed data and integration tests.

### Phase 3: Queue and Workers

Depends on persisted scrape runs and source records.

1. Add Celery app.
2. Enqueue scrape tasks from API.
3. Run Scrapling workers from queue.
4. Add retry, dead-letter, and source pause behavior.
5. Stream progress over WebSockets.

### Phase 4: AI

Depends on listings and resumes.

1. Resume upload and parsing.
2. Embedding pipeline.
3. Job relevance scoring.
4. Semantic search.
5. Cover letter draft generation.

### Phase 5: SaaS Commercial Layer

Depends on auth, tenants, and usage counters.

1. Clerk or Auth0 auth.
2. Tenant RBAC.
3. Stripe checkout, portal, and webhooks.
4. Usage limits by plan.
5. Team invites and admin panel.
6. Audit logs and API keys.

### Phase 6: Production

Depends on stable service boundaries.

1. GitHub Actions CI/CD.
2. Kubernetes manifests or Helm charts.
3. Terraform cloud infrastructure.
4. Observability with OpenTelemetry, Prometheus, Grafana, and Sentry.
5. Compliance workflows and retention jobs.

## Agent Work Split

Use agents by ownership boundary:

- Backend Core Agent: `services/api`
- Scraper Agent: `services/scraper`
- Frontend Agent: `apps/web`
- DevOps Agent: Docker, Compose, CI, scripts
- AI Agent: `services/ai`
- QA/Security Agent: tests, tenant isolation, RBAC checks, validation

Parallel-safe work:

- Frontend dashboard and backend API can be built together once endpoint shapes are agreed.
- Scraper adapters can be built while the API uses mock or in-memory scrape runs.
- Docker and CI can be built while app code is being written.
- AI service can be scaffolded while resume upload APIs are being added.

Dependency-sensitive work:

- Database migrations must follow model decisions.
- RBAC must follow auth and tenant membership.
- Stripe plan limits must follow usage counters.
- AI matching must follow resume parsing and job normalization.
- Queue workers must follow scrape-run persistence.
