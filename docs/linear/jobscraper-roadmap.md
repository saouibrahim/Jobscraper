# JobScraper Linear Roadmap

Use this as the source list for the Linear `JobScraper` workspace.

## Project: Production Launch

### Issue: Replace API state snapshot with normalized PostgreSQL repositories

- Priority: Urgent
- Labels: backend, database, production
- Estimate: 8
- Description: Replace the current in-memory/state snapshot repository with PostgreSQL repositories based on `docs/architecture/database-schema.sql`.
- Acceptance criteria:
  - Users, tenants, memberships, preferences, sources, jobs, resumes, applications, saved searches, bookmarks, and audit logs persist in normalized tables.
  - API reads and writes are tenant-scoped.
  - Database migrations are repeatable.
  - Local Docker Postgres can initialize and run the API without demo-only state.

### Issue: Finish Clerk production authentication

- Priority: Urgent
- Labels: auth, security, production
- Estimate: 5
- Description: Configure Clerk OAuth for real sign-in/sign-up and enforce JWT validation in the API.
- Acceptance criteria:
  - Google and GitHub OAuth are enabled in Clerk.
  - `JOBSCRAPER_API_AUTH_REQUIRED=true` blocks unauthenticated API access.
  - API maps Clerk subjects to users and tenants.
  - Admin access is granted only through `JOBSCRAPER_API_PLATFORM_ADMIN_EMAILS`.
  - Login and signup redirect to `/workspace`.

### Issue: Add Stripe subscriptions and customer portal

- Priority: High
- Labels: billing, backend, frontend
- Estimate: 8
- Description: Replace the billing stub with real Stripe checkout, subscription status sync, customer portal, and webhook handling.
- Acceptance criteria:
  - Starter, Pro, and Team products exist in Stripe.
  - Checkout sessions are created by the API.
  - Webhooks update tenant subscription status and plan.
  - Users can open the Stripe customer portal.
  - Failed payments and cancellations update access rules.

### Issue: Enforce plan limits

- Priority: High
- Labels: billing, backend, product
- Estimate: 5
- Description: Enforce plan limits for active sources, listings, AI usage, users, and scraping frequency.
- Acceptance criteria:
  - Starter users are limited to configured active source count.
  - Listing ingestion respects plan quotas.
  - AI resume analysis counts against usage.
  - UI explains limits before blocking actions.
  - API returns clear upgrade-needed errors.

### Issue: Store CV files in S3-compatible storage

- Priority: High
- Labels: storage, resumes, backend
- Estimate: 5
- Description: Store uploaded PDF/DOCX CV files in S3, Cloudflare R2, AWS S3, or MinIO-compatible object storage.
- Acceptance criteria:
  - Uploaded files are saved to object storage.
  - Resume metadata stores object key, MIME type, file size, and owner.
  - Existing text extraction still works.
  - Users can delete uploaded CVs.
  - Object keys are tenant/user scoped.

### Issue: Move scraper execution to queue workers

- Priority: High
- Labels: scraping, queue, backend
- Estimate: 8
- Description: Replace direct API-to-scraper execution with RabbitMQ/Celery or equivalent queue workers.
- Acceptance criteria:
  - API enqueues scrape jobs.
  - Workers process jobs asynchronously.
  - Runs progress through queued, running, succeeded, partial, failed.
  - Retries and backoff are implemented.
  - User can see scrape status without blocking API requests.

### Issue: Add scheduled scraping every 3 hours

- Priority: High
- Labels: scraping, scheduler
- Estimate: 5
- Description: Schedule enabled sources to scrape automatically based on cadence.
- Acceptance criteria:
  - Sources with `is_active=true` run on their cadence.
  - Default cadence is 180 minutes.
  - Scheduler respects plan limits and source restrictions.
  - Runs are logged with stats and errors.
  - Paused sources do not run.

### Issue: Add source-specific scraper adapters

- Priority: High
- Labels: scraping, adapters
- Estimate: 8
- Description: Add robust adapters for allowed sources like company career pages, France Travail, APEC, Remote OK, We Work Remotely, and other public/authorized sources.
- Acceptance criteria:
  - At least five production-safe adapters exist.
  - Each adapter has selectors, normalization, and tests.
  - Restricted platforms are clearly marked and blocked unless authorized.
  - Failures return user-friendly messages.

### Issue: Implement legal-safe restricted source handling

- Priority: Urgent
- Labels: scraping, legal, security
- Estimate: 5
- Description: Harden source policy handling for LinkedIn, Glassdoor, and other restricted platforms.
- Acceptance criteria:
  - Restricted sources require official API, partner feed, export, or explicit authorization.
  - UI explains why unrestricted scraping is not available.
  - API blocks restricted public scraping by default.
  - Admin audit log records restricted source changes.

### Issue: Wire OpenSearch for fast listing search

- Priority: Medium
- Labels: search, backend, infra
- Estimate: 5
- Description: Index jobs in OpenSearch for fast keyword search, filtering, and faceted listing exploration.
- Acceptance criteria:
  - Jobs are indexed after ingestion.
  - `/v1/jobs` can query OpenSearch when enabled.
  - Filters include source, remote, location, company, tags, and date.
  - Fallback to PostgreSQL works when OpenSearch is disabled.

### Issue: Wire vector search for semantic matching

- Priority: Medium
- Labels: ai, vector-search, matching
- Estimate: 8
- Description: Add embeddings for CVs and jobs to support semantic search and relevance scoring.
- Acceptance criteria:
  - CV and job embeddings are created through configured provider.
  - Vector store can be Weaviate or Pinecone.
  - Matching score combines semantic similarity and explicit filters.
  - UI explains why a job matched.

### Issue: Implement AI-generated cover letters

- Priority: Medium
- Labels: ai, resumes, applications
- Estimate: 5
- Description: Generate cover letter drafts using the user's CV, job listing, and preferences.
- Acceptance criteria:
  - User can generate a cover letter from a job listing.
  - Output is editable before saving.
  - Token usage is capped.
  - Generated letters are stored per application.

### Issue: Add production support email provider

- Priority: Medium
- Labels: support, email, frontend
- Estimate: 3
- Description: Replace the local contact form success-only behavior with real email delivery.
- Acceptance criteria:
  - Contact form sends to `NEXT_PUBLIC_SUPPORT_EMAIL`.
  - API validates message body and rate limits submissions.
  - User sees clear success/error state.
  - Support email is configurable from environment.

### Issue: Add Sentry monitoring

- Priority: Medium
- Labels: observability, frontend, backend
- Estimate: 3
- Description: Add Sentry to web, API, AI, and scraper services.
- Acceptance criteria:
  - Frontend exceptions report to Sentry.
  - Backend exceptions report to Sentry.
  - Release/environment tags are configured.
  - Sensitive payloads are scrubbed.

### Issue: Add PostHog product analytics

- Priority: Medium
- Labels: analytics, frontend, product
- Estimate: 3
- Description: Track product events for onboarding, CV upload, source activation, scrape runs, and applications.
- Acceptance criteria:
  - Events are tracked after consent-safe setup.
  - User identity maps to tenant/user ID.
  - Sensitive CV/job content is not sent.
  - Product funnel dashboard can be created.

### Issue: Add audit logs

- Priority: Medium
- Labels: security, backend
- Estimate: 5
- Description: Persist important user/admin actions in audit logs.
- Acceptance criteria:
  - Logs include actor, tenant, action, resource, timestamp, IP, and metadata.
  - Admin AI provider changes are audited.
  - Source policy changes are audited.
  - Billing/subscription changes are audited.

### Issue: Add API rate limiting

- Priority: High
- Labels: security, backend
- Estimate: 5
- Description: Protect public and authenticated API endpoints from abuse.
- Acceptance criteria:
  - Redis-backed rate limiting is enabled.
  - Contact, auth-adjacent, AI, and scrape endpoints have stricter limits.
  - API returns clear 429 responses.
  - Limits are tenant/user aware.

### Issue: Add deployment target configuration

- Priority: High
- Labels: devops, deployment
- Estimate: 8
- Description: Prepare deploy configuration for the chosen platform.
- Acceptance criteria:
  - Deployment target is selected: AWS, GCP, Railway, Render, Fly.io, or VPS.
  - Web, API, AI, scraper, workers, and scheduler can deploy.
  - Environment variables are documented.
  - Health checks are configured.
  - Rollback path is documented.

### Issue: Fix local Docker verification

- Priority: High
- Labels: devops, local-dev
- Estimate: 3
- Description: Resolve local Docker permission/config issue so images can be built and verified.
- Acceptance criteria:
  - `docker-compose --profile app build api` works locally.
  - Docker config permission issue is resolved.
  - API image installs PyJWT and psycopg successfully.
  - `docker-compose --profile app --profile web up -d --build` starts all needed services.

### Issue: Add backend tests

- Priority: Medium
- Labels: testing, backend
- Estimate: 8
- Description: Add API tests for auth, users, tenants, sources, scrape runs, resume analysis, and applications.
- Acceptance criteria:
  - Tests run in CI.
  - Auth-required routes are covered.
  - Tenant isolation is covered.
  - Scrape ingestion and deduplication are covered.
  - Resume analysis fallback is covered.

### Issue: Add scraper tests

- Priority: Medium
- Labels: testing, scraping
- Estimate: 5
- Description: Add tests for Scrapling runner, normalization, policy blocking, and source adapters.
- Acceptance criteria:
  - Static fixture pages are used.
  - Restricted source policy tests exist.
  - Deduplication fingerprints are stable.
  - Adapter failures are user-safe.

### Issue: Add billing webhook tests

- Priority: Medium
- Labels: testing, billing
- Estimate: 5
- Description: Cover Stripe webhook events and tenant subscription state transitions.
- Acceptance criteria:
  - Checkout completed event activates subscriptions.
  - Failed payment marks tenant past due.
  - Cancellation updates tenant status.
  - Duplicate webhook delivery is idempotent.

### Issue: Legal review before public paid launch

- Priority: Urgent
- Labels: legal, launch
- Estimate: 3
- Description: Review Terms, Privacy Policy, Refund/Cancellation Policy, scraping restrictions, and AI provider disclosures.
- Acceptance criteria:
  - Company legal entity is added.
  - Support/contact email is final.
  - Processor list is accurate.
  - Refund/cancellation policy matches Stripe setup and local laws.
  - Scraping policy is reviewed.

### Issue: Admin dashboard polish

- Priority: Medium
- Labels: frontend, admin, ux
- Estimate: 5
- Description: Improve platform admin controls for AI provider, deployment readiness, billing health, users, and source policies.
- Acceptance criteria:
  - Admin-only sections are visually separated.
  - Non-admin users do not see platform controls.
  - Readiness checklist gives actionable setup steps.
  - Empty/error/loading states are clear.

### Issue: Improve onboarding UX

- Priority: Medium
- Labels: frontend, onboarding, ux
- Estimate: 5
- Description: Make the first-run flow simple for non-technical users.
- Acceptance criteria:
  - User starts with preferences.
  - Next step guides to CV upload.
  - Next step guides to source selection.
  - Listings page explains what to do after clicking apply.
  - Progress is visible and easy to understand.
