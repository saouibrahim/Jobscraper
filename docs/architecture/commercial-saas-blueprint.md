# JobScraper Commercial SaaS Blueprint

## 1. Complete System Architecture

JobScraper should be built as an API-first, multi-tenant SaaS platform with clear service boundaries. The most important architectural choice is to keep scraping, search, AI, and CRM workflows independently scalable.

```mermaid
flowchart LR
  User["Web / Mobile User"] --> CDN["Cloudflare CDN + WAF"]
  CDN --> Web["Next.js Web App"]
  Web --> BFF["FastAPI API Gateway"]
  BFF --> Auth["Clerk or Auth0"]
  BFF --> Core["Core Domain API"]
  BFF --> GraphQL["GraphQL Read API"]
  BFF --> WS["WebSocket Gateway"]

  Core --> PG["PostgreSQL"]
  Core --> Redis["Redis Cache"]
  Core --> S3["S3 Object Storage"]
  Core --> Search["OpenSearch"]
  Core --> Vector["Weaviate or Pinecone"]

  Core --> Queue["RabbitMQ or Redis Queue"]
  Scheduler["Scrape Scheduler"] --> Queue
  Queue --> Workers["Scrapling Worker Pool"]
  Workers --> Sources["Job Sources"]
  Workers --> Normalize["Normalize + Deduplicate"]
  Normalize --> PG
  Normalize --> Search
  Normalize --> Vector

  AI["AI Service"] --> Vector
  AI --> PG
  AI --> S3

  Core --> Stripe["Stripe Billing"]
  Core --> Email["Email Provider"]
  Core --> Calendar["Calendar Provider"]
  Core --> Webhooks["Outbound Webhooks"]

  Telemetry["Sentry + OpenTelemetry"] --> Logs["Logs / Metrics / Traces"]
  Workers --> Telemetry
  Core --> Telemetry
  Web --> Telemetry
```

### Service Boundaries

| Service | Responsibility | Scale Pattern |
| --- | --- | --- |
| `apps/web` | Next.js UI, dashboard, kanban, settings, billing | Edge/CDN plus server rendering |
| `services/api` | REST API, GraphQL, RBAC, tenancy, billing, webhooks | Horizontal stateless pods |
| `services/scraper` | Scrapling orchestration, source adapters, retry, normalization | Queue-backed worker autoscaling |
| `services/ai` | embeddings, resume parsing, scoring, recommendations, cover letters | GPU or model API backed workers |
| `packages/shared` | shared TypeScript contracts, OpenAPI client, design primitives | Versioned internal package |
| `infra` | Terraform, Kubernetes, observability, CI/CD | environment-specific modules |

## 2. Recommended Folder Structure

```text
Jobscraper/
  apps/
    web/
      app/
      components/
      features/
      lib/
      styles/
      tests/
  services/
    api/
      app/
        main.py
        core/
        modules/
          auth/
          tenants/
          jobs/
          applications/
          billing/
          integrations/
          admin/
        graphql/
        workers/
      tests/
    scraper/
      app/
        jobscraper_scraper/
          platforms/
          models.py
          normalization.py
          scrapling_runner.py
        main.py
      tests/
    ai/
      app/
      tests/
  packages/
    config/
    contracts/
    ui/
  infra/
    docker/
    kubernetes/
    terraform/
    observability/
  docs/
    architecture/
  scrapling/
```

## 3. Database Schema

The detailed SQL draft is in [database-schema.sql](A:/codeProjects/Jobscraper/docs/architecture/database-schema.sql).

Core data groups:

- Tenancy: tenants, users, memberships, roles, permissions.
- Sources: job sources, source credentials, schedules, scrape runs, scrape tasks.
- Jobs: raw listings, normalized listings, dedupe fingerprints, bookmarks, saved searches, tags.
- CRM: applications, pipeline stages, notes, reminders, activities, audit log.
- Documents: resumes, cover letters, parsed resume entities, generated variants.
- AI: embeddings metadata, matching scores, recommendation events, prompt audit records.
- SaaS: plans, subscriptions, invoices, usage counters, API keys.
- Integrations: email accounts, calendar accounts, webhooks, notification preferences.

## 4. API Architecture

Use REST for commands and integrations, GraphQL for dashboard read models, and WebSockets for real-time updates.

- REST: source creation, scrape run triggers, application mutations, uploads, billing webhooks.
- GraphQL: kanban board, listing search pages, analytics dashboards, admin overview.
- WebSockets: scrape progress, kanban card movement, notifications, team collaboration.
- Authentication: Clerk or Auth0 JWT validation at the API edge.
- Authorization: tenant-scoped RBAC enforced in every repository query.

The detailed contract is in [api-architecture.md](A:/codeProjects/Jobscraper/docs/architecture/api-architecture.md).

## 5. Scraping Workflow Design

The scraper service wraps the existing Scrapling submodule instead of forking or modifying it. Each source adapter converts a platform-specific listing page into a normalized internal listing.

```mermaid
sequenceDiagram
  participant UI as Source Dashboard
  participant API as Core API
  participant Q as Queue
  participant W as Scrapling Worker
  participant N as Normalizer
  participant DB as PostgreSQL
  participant OS as OpenSearch
  participant V as Vector DB

  UI->>API: Create source or trigger run
  API->>DB: Persist source and scrape_run
  API->>Q: Enqueue scrape tasks
  W->>Q: Claim task
  W->>W: Fetch with Scrapling
  W->>N: Extract raw listings
  N->>N: Normalize, fingerprint, deduplicate
  N->>DB: Upsert jobs and run results
  N->>OS: Index searchable fields
  N->>V: Store embedding references
  API->>UI: Stream progress via WebSocket
```

More detail is in [scraping-workflow.md](A:/codeProjects/Jobscraper/docs/architecture/scraping-workflow.md).

## 6. Infrastructure Diagram

```mermaid
flowchart TB
  subgraph Edge
    CF["Cloudflare DNS / WAF / Bot Rules"]
  end

  subgraph Cloud["AWS or GCP"]
    LB["Managed Load Balancer"]
    K8S["Kubernetes Cluster"]
    RDS["Managed PostgreSQL"]
    Cache["Managed Redis"]
    MQ["RabbitMQ Cluster or Managed Queue"]
    OS["Managed OpenSearch"]
    Obj["S3-compatible Object Storage"]
    Secrets["Secrets Manager"]
    Metrics["Prometheus / Grafana"]
  end

  CF --> LB
  LB --> K8S
  K8S --> RDS
  K8S --> Cache
  K8S --> MQ
  K8S --> OS
  K8S --> Obj
  K8S --> Secrets
  K8S --> Metrics
```

## 7. Deployment Strategy

Use three environments: `dev`, `staging`, and `production`.

- CI validates TypeScript, Python linting, unit tests, schema migrations, OpenAPI generation, and Docker builds.
- CD deploys immutable images to Kubernetes through environment-specific Helm values.
- Database migrations run as a gated deployment job before API rollout.
- Scraper workers deploy separately from API pods so crawler capacity can be raised without scaling the whole app.
- Feature flags gate high-risk scraping sources, AI scoring, and billing flows.
- Production uses blue-green or canary deploys for API and web, rolling deploys for workers.
- Nightly jobs test source adapters against controlled fixtures and approved public sample pages.

## 8. SaaS Monetization Structure

| Plan | Target | Limits | Features |
| --- | --- | --- | --- |
| Free | Individual validation | 1 seat, 3 sources, 100 listings/month | Manual scraping, bookmarks, basic kanban |
| Pro | Active job seekers | 1-3 seats, 25 sources, 5k listings/month | AI matching, resume library, alerts, saved searches |
| Team | Career teams and agencies | 5-25 seats, 100 sources, 50k listings/month | Collaboration, roles, analytics, email/calendar integrations |
| Business | Recruiting agencies and universities | 25-100 seats, custom listing volume | SSO, audit logs, API access, advanced webhooks |
| Enterprise | Regulated or high-volume customers | Contracted | Dedicated region, custom retention, legal review, premium support |

Usage meters:

- Listing ingestion volume.
- Scrape task count.
- Browser-minute consumption.
- AI token usage.
- Embedding count.
- API request volume.
- Storage volume for resumes and documents.

## 9. Security Best Practices

- Enforce tenant isolation in the database through `tenant_id` on every domain table and optional PostgreSQL row-level security.
- Validate JWTs server-side and map external identities to internal users.
- Use RBAC plus resource ownership checks for every mutation.
- Encrypt secrets at rest using cloud KMS and never store source credentials in plaintext.
- Store API keys as hashed tokens with scoped permissions and rotation metadata.
- Sign inbound Stripe and integration webhooks.
- Sign outbound webhooks with per-tenant secrets.
- Use object storage pre-signed URLs for uploads and downloads.
- Keep audit logs append-only and immutable at the application layer.
- Add rate limits by tenant, user, API key, and source.
- Redact personal data from logs and traces.
- Apply GDPR retention policies for resumes, notes, and application records.
- Run SAST, dependency scanning, IaC scanning, and container scanning in CI.

## 10. MVP Roadmap

1. Auth, tenant creation, basic RBAC.
2. Source management with custom source support.
3. Queue-backed scraper service using Scrapling.
4. Raw and normalized job listing storage.
5. Deduplication by canonical URL, source ID, title, company, and location.
6. Listing search, filters, saved searches, bookmarks.
7. Application kanban with stages, notes, tags, and reminders.
8. Resume upload and document storage.
9. Basic AI relevance score using resume text plus job description.
10. Email notifications for saved search matches.
11. Stripe plans and usage tracking.
12. Admin dashboard for tenants, users, sources, and scrape health.

## 11. Enterprise Scaling Roadmap

- Add per-tenant data residency and region pinning.
- Add SSO/SAML, SCIM provisioning, and enterprise RBAC policies.
- Move high-volume scrape scheduling to partitioned queues by source and region.
- Add OpenTelemetry traces across API, queue, scraper, and AI workers.
- Add source adapter test harnesses with snapshots and failure classification.
- Add warehouse exports to BigQuery, Snowflake, or S3 parquet.
- Add policy engine for source-specific compliance rules.
- Add enterprise webhooks and idempotent event replay.
- Add dedicated worker pools for customers with contractual source access.
- Add anomaly detection for scraper block rates, duplicate spikes, and source drift.

## 12. Recommended Development Phases

| Phase | Goal | Exit Criteria |
| --- | --- | --- |
| 0 | Product and compliance definition | Source policy, MVP personas, data retention rules |
| 1 | Platform foundation | Auth, tenants, RBAC, PostgreSQL, Redis, object storage |
| 2 | Scraping foundation | Scrapling worker, queues, source dashboard, runs, retries |
| 3 | Job CRM | Search, filters, bookmarks, kanban, notes, tags |
| 4 | AI layer | resume parsing, embeddings, matching, recommendations |
| 5 | Monetization | Stripe billing, limits, usage metering, admin tools |
| 6 | Enterprise readiness | SSO, audit logs, observability, compliance exports |
| 7 | Scale hardening | multi-region, partitioned workers, advanced cost controls |

## Recommendations

### Anti-Bot and Access Restrictions

Use a compliance-first access model. The product should support public pages, customer-authorized pages, official APIs, data partnerships, and user-provided exports. Do not design the default product around bypassing access controls, CAPTCHAs, login walls, or contractual restrictions.

Operationally safe measures:

- Respect robots.txt and site terms at the source policy level.
- Use conservative rate limits, jitter, exponential backoff, and source-level crawl windows.
- Identify JobScraper when a partner or customer agreement requires it.
- Maintain per-source block-rate metrics and automatic pause rules.
- Use cached pages and incremental scraping to reduce repeated requests.
- Prefer official APIs or ATS XML feeds where available.

### Scaling Scrapers

- Partition queues by source type, tenant tier, and region.
- Use browser workers only for sources that require JavaScript.
- Use static Scrapling fetchers for simple pages and dynamic or stealth sessions for JavaScript-heavy approved sources.
- Track browser-minutes as a first-class cost metric.
- Autoscale workers from queue depth, task latency, and browser CPU/memory.
- Use separate worker pools for experimental adapters.

### Handling LinkedIn Restrictions

LinkedIn should be treated as a restricted source. Recommended product paths:

- Prefer official LinkedIn integrations, partner access, user exports, or customer-provided datasets.
- Do not scrape behind login walls or bypass access controls.
- Make LinkedIn source enablement require an admin compliance acknowledgment.
- Store source policy decisions and legal basis in the audit log.
- Offer browser-assisted manual import or CSV import for users when automated collection is not permitted.

### Queue Orchestration

- Use one command queue for scrape requests and one event stream for scrape results.
- Make every task idempotent with a `task_id`, `source_id`, `run_id`, and retry count.
- Use dead-letter queues for blocked, malformed, or repeatedly failing tasks.
- Persist state transitions in PostgreSQL so the UI can recover after queue outages.
- Use Celery for Python-first workers or BullMQ if the orchestration layer moves to Node.js.

### Distributed Scraping

- Assign source leases to workers to avoid duplicate crawls.
- Keep crawl checkpoints in object storage or Redis with a database pointer.
- Route region-specific tasks to region-specific worker pools.
- Enforce per-domain concurrency across the whole cluster, not just per worker.
- Use source adapter versions so old and new extraction logic can coexist during migrations.

### Observability

- Metrics: success rate, block rate, retry rate, listing yield, duplicate ratio, cost per listing, browser-minutes, queue age.
- Logs: structured JSON with tenant, source, run, task, adapter version, and redacted URL metadata.
- Traces: API request to queue publish to worker task to database upsert.
- Alerts: blocked-source spike, zero-yield run, queue latency, OpenSearch lag, embedding failures, webhook failures.

### Cost Optimization

- Prefer static fetchers over browser sessions when possible.
- Cache unchanged pages using ETag, last-modified, and content hash checks.
- Batch OpenSearch and vector writes.
- Delay embeddings until a listing passes dedupe and freshness checks.
- Tier AI scoring by plan and run full scoring asynchronously.
- Archive old raw HTML and logs to cold storage.
- Use spot or preemptible nodes only for retry-safe workers.

### Legal Compliance for Scraping

- Maintain a source registry with terms, robots policy, data categories, legal basis, and allowed schedule.
- Capture customer authorization for custom sources.
- Avoid collecting unnecessary personal data.
- Provide deletion, export, and retention controls for GDPR workflows.
- Keep an immutable audit trail for source configuration and scrape runs.
- Review high-risk sources with counsel before production enablement.

Reference points for implementation policy:

- Google Search Central explains that robots.txt communicates which paths crawlers may request: https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt
- GDPR Article 5 covers lawfulness, purpose limitation, data minimisation, accuracy, storage limitation, integrity, confidentiality, and accountability: https://gdpr.eu/article-5-how-to-process-personal-data/
- LinkedIn's User Agreement restricts unauthorized automated access, so LinkedIn should use official, partner, export, or customer-authorized paths only: https://www.linkedin.com/legal/user-agreement
