# API Architecture

## Principles

- API-first: every UI workflow must be backed by documented REST, GraphQL, or WebSocket contracts.
- Tenant-safe by default: all domain operations require a tenant scope.
- Command/query split: REST handles mutations and integrations; GraphQL handles read-heavy dashboards.
- Event-driven updates: long-running scraper and AI work reports progress through persisted events plus WebSockets.

## Authentication

Use Clerk or Auth0 as the identity provider. The API validates JWTs, maps external subject IDs to internal users, and loads tenant memberships.

Required JWT claims:

```json
{
  "sub": "idp_user_id",
  "email": "user@example.com",
  "org_id": "optional_external_org_id",
  "roles": ["admin"]
}
```

## REST Surface

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/v1/me` | Current user, memberships, feature flags |
| `GET` | `/v1/tenants/{tenant_id}` | Tenant profile |
| `POST` | `/v1/tenants` | Create tenant |
| `GET` | `/v1/sources` | List job sources |
| `POST` | `/v1/sources` | Create source |
| `PATCH` | `/v1/sources/{source_id}` | Update source config |
| `DELETE` | `/v1/sources/{source_id}` | Delete one source in the authenticated user's tenant |
| `POST` | `/v1/job-search/discover-sources` | Discover legal public sources for a country, city/state, and keywords |
| `POST` | `/v1/job-search/save-sources` | Save selected sources without starting a scrape or consuming an ad credit |
| `POST` | `/v1/job-search/start` | Create a progressive job-search scrape run from selected source IDs |
| `GET` | `/v1/job-search/runs/{run_id}/listings` | Poll progressive run status and jobs found so far |
| `POST` | `/v1/ads/rewarded/session` | Create a short-lived rewarded-ad session for a Free user |
| `POST` | `/v1/ads/rewarded/grant` | Exchange a completed ad event for a single-use scrape credit |
| `POST` | `/v1/scrape-runs/batch` | Trigger all selected saved sources with one scrape credit |
| `POST` | `/v1/sources/{source_id}/runs` | Trigger scrape run |
| `GET` | `/v1/scrape-runs/{run_id}` | Scrape run status |
| `GET` | `/v1/jobs` | Filtered job listing search |
| `GET` | `/v1/jobs/{job_id}` | Job detail |
| `POST` | `/v1/jobs/{job_id}/bookmark` | Bookmark listing |
| `POST` | `/v1/saved-searches` | Create saved search |
| `POST` | `/v1/applications` | Add job to CRM pipeline |
| `PATCH` | `/v1/applications/{application_id}` | Update stage, status, owner |
| `POST` | `/v1/applications/{application_id}/notes` | Add note |
| `POST` | `/v1/resumes` | Upload resume metadata and pre-signed URL |
| `POST` | `/v1/ai/job-score` | Score a job against a resume |
| `POST` | `/v1/ai/cover-letter` | Generate cover letter draft |
| `GET` | `/v1/analytics/overview` | SaaS and CRM analytics |
| `POST` | `/v1/webhooks` | Create outbound webhook |
| `POST` | `/v1/api-keys` | Create API key |
| `POST` | `/v1/billing/checkout` | Create Stripe checkout session |
| `POST` | `/v1/billing/portal` | Create Stripe billing portal session |
| `POST` | `/v1/billing/stripe/webhook` | Stripe inbound webhook |

## Progressive Job Search API

Source discovery is deterministic and safe by default. API-backed sources are only returned when every required credential is configured with a non-empty value. This keeps unavailable integrations out of the customer source picker instead of exposing disabled or owner-facing setup choices. For example, an environment with only `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` configured returns Adzuna where its country coverage applies, while France Travail, USAJOBS, and Jooble remain omitted.

```http
POST /v1/job-search/discover-sources
```

```json
{
  "country": "France",
  "city": "Paris",
  "region": null,
  "keywords": ["data scientist", "machine learning engineer"],
  "remote_allowed": true
}
```

```http
POST /v1/job-search/start
```

The API creates or reuses tenant source records for the chosen adapters, creates a `job_search_run`, then runs selected sources in the background. A failure in one source is stored on the run and does not stop the others.

```json
{
  "country": "France",
  "city": "Paris",
  "region": null,
  "keywords": ["data scientist"],
  "selected_sources": ["greenhouse", "lever"],
  "cv_profile_id": "resume_123",
  "remote_allowed": true
}
```

```http
GET /v1/job-search/runs/{run_id}/listings
```

This polling endpoint returns `running`, `completed`, `completed_with_errors`, or `failed`, the current source name, jobs found, and saved job records with `ai_score` when CV compatibility could be computed.

Source reads and mutations are tenant-scoped. In production, `JOBSCRAPER_API_AUTH_REQUIRED=true` rejects unauthenticated source deletion, and a source ID owned by another tenant resolves as not found.

Free users may edit or replace their three saved sources at any time. Saving sources never requires an advertisement. When rewarded ads are enabled, Free includes three ad-supported scrape starts per rolling 24 hours, and manual Free scrape endpoints require a short-lived, single-use `rewarded_ad_credit`. Pro and Enterprise plans bypass the ad credit and are eligible for scheduled scraping. The scheduler does not queue Free-plan sources.

## GraphQL Read Models

GraphQL should expose composed dashboard views that would be expensive to stitch in the frontend.

```graphql
type Query {
  dashboard(tenantId: ID!): Dashboard!
  kanbanBoard(tenantId: ID!, filters: ApplicationFilter): KanbanBoard!
  jobSearch(tenantId: ID!, filters: JobFilter!, page: PageInput): JobSearchResult!
  sourceHealth(tenantId: ID!): [SourceHealth!]!
}

type Mutation {
  moveApplication(input: MoveApplicationInput!): Application!
  assignApplication(input: AssignApplicationInput!): Application!
}
```

## WebSocket Topics

| Topic | Payload |
| --- | --- |
| `tenant:{tenant_id}:scrape_runs` | run status, counts, error summaries |
| `tenant:{tenant_id}:applications` | kanban move events, assignments, notes |
| `tenant:{tenant_id}:notifications` | alert, saved search match, billing issue |
| `tenant:{tenant_id}:ai_jobs` | resume parse and scoring progress |

## Error Shape

```json
{
  "error": {
    "code": "SOURCE_RATE_LIMITED",
    "message": "The source is paused because it exceeded its configured request policy.",
    "request_id": "req_123",
    "details": {
      "source_id": "src_123",
      "retry_after_seconds": 3600
    }
  }
}
```

## Authorization Matrix

| Capability | Owner | Admin | Recruiter | Analyst | Viewer |
| --- | --- | --- | --- | --- | --- |
| Manage billing | yes | yes | no | no | no |
| Manage members | yes | yes | no | no | no |
| Manage sources | yes | yes | yes | no | no |
| Trigger scrape runs | yes | yes | yes | no | no |
| Manage applications | yes | yes | yes | no | no |
| View analytics | yes | yes | yes | yes | yes |
| Manage API keys | yes | yes | no | no | no |
| View audit logs | yes | yes | no | yes | no |

## API Versioning

- Public REST APIs live under `/v1`.
- Breaking API changes require `/v2` and at least one full billing cycle of overlap for paying customers.
- GraphQL fields are deprecated before removal.
- Webhook event schemas include `event_version`.
