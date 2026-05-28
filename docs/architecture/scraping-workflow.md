# Scraping Workflow Design

## Source Lifecycle

1. User creates a source in the dashboard.
2. API validates the source type, schedule, policy, and tenant limits.
3. API persists the source and emits `source.created`.
4. Scheduler creates future scrape windows based on plan, compliance policy, and source health.
5. Scrape tasks are placed on a queue with tenant, source, adapter version, and priority metadata.
6. Scrapling workers claim tasks, fetch pages, extract raw listings, and emit structured results.
7. Normalizer cleans fields, classifies seniority and location, extracts salary, and creates fingerprints.
8. Deduper upserts listings and links duplicates to a canonical job.
9. Indexers update OpenSearch and vector storage.
10. API streams run progress to the UI and emits webhook events if configured.

## Worker Types

| Worker | Backing Tool | Use Case |
| --- | --- | --- |
| Static worker | Scrapling `Fetcher` / `AsyncFetcher` | Fast HTML pages and ATS feeds |
| Dynamic worker | Scrapling `DynamicFetcher` | JavaScript-rendered job boards |
| Stealth worker | Scrapling `StealthyFetcher` | Approved sources with stronger bot defenses |
| Import worker | CSV, XML, partner APIs | User exports, ATS feeds, official integrations |
| AI enrichment worker | AI service | scoring, embeddings, NLP extraction |

## Adapter Contract

Each platform adapter should implement:

```python
class SourceAdapter:
    source_type: str
    version: str

    async def discover(self, source_config): ...
    async def fetch(self, task): ...
    async def extract(self, response): ...
    async def normalize(self, raw_item): ...
```

The service scaffold starts with a generic Scrapling runner in [scrapling_runner.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/scrapling_runner.py).

## Deduplication

Deduplication should be layered:

- Exact URL match after canonicalization.
- Source native ID match when available.
- Company plus title plus location fingerprint.
- Description similarity hash for reposted roles.
- Embedding similarity for cross-source duplicate detection.

Recommended canonical record:

- Keep first-seen timestamp.
- Preserve all source appearances.
- Track latest active source.
- Maintain confidence score for fuzzy duplicates.

## Retry and Failure Classes

| Failure Class | Retry? | Action |
| --- | --- | --- |
| Network timeout | yes | exponential backoff |
| HTTP 429 | yes | pause source and retry after configured window |
| HTTP 403 | limited | mark as restricted and require policy review |
| CAPTCHA / access wall | no by default | pause and require approved access path |
| Parser empty yield | limited | run adapter drift check |
| Schema validation error | no | dead-letter task and alert adapter owner |

## Scheduling

- Use per-source schedules with jitter.
- Add freshness windows per job category and geography.
- Pause unhealthy sources automatically.
- Apply plan-based quotas before queueing tasks.
- Keep manual runs lower priority than production scheduled runs unless the tenant is on a paid plan.

## Source Policy Model

Every source should have a policy record:

- `allowed`: whether automated collection is currently enabled.
- `access_type`: public, official_api, customer_authorized, user_export, partner_feed, restricted.
- `robots_reviewed_at`: last review timestamp.
- `terms_reviewed_at`: last review timestamp.
- `rate_limit_per_hour`: enforced by scheduler and workers.
- `requires_admin_ack`: whether tenant admin must acknowledge policy.
- `notes`: internal compliance notes.

## Observability Events

Emit events for:

- `scrape_run.started`
- `scrape_task.claimed`
- `scrape_task.retrying`
- `scrape_task.dead_lettered`
- `listing.raw_extracted`
- `listing.normalized`
- `listing.duplicate_detected`
- `listing.indexed`
- `source.paused`
- `source.policy_required`

## Scrapling Integration Notes

Use Scrapling's spider framework for larger crawls where checkpointing and concurrency matter. Use direct fetchers for single-page previews, source validation, and small imports.

Recommended mapping:

- Company career page: static fetcher first, dynamic fetcher if JavaScript is required.
- ATS pages: static fetcher or import worker when feeds exist.
- General job boards: source-specific adapter with strict rate policy.
- Restricted platforms: official API, exports, or disabled automation unless approved.
