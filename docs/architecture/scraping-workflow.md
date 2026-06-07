# Scraping Workflow Design

## Source Lifecycle

1. User enters country, city/state, keywords, and optional CV in the Sources page.
2. API runs source discovery and returns public ATS adapters, official APIs, and career page options with availability status.
3. User selects sources and clicks `Save sources`. Saving never requires an advertisement.
4. The user opens Listings and clicks `Start scraper`; Free users complete the rewarded-ad step there when it is enabled.
5. API creates a `job_search_run`, starts selected source runs in the background, and persists progress after each source.
6. Scraper service receives one source request at a time, validates policy, and uses Scrapling to fetch/extract listings.
7. API normalizes, deduplicates, saves, and scores jobs as soon as each source returns.
8. Listings page polls `/v1/job-search/runs/{run_id}/listings` and refreshes the inbox while the run continues.
9. Final run status becomes `completed`, `completed_with_errors`, `failed`, or `cancelled`.
10. Pro and Enterprise sources are eligible for recurring checks every three hours by default. Free users can change their three saved sources at any time and start manual runs through the rewarded-ad flow.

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

The service scaffold starts with a generic Scrapling runner in [scrapling_runner.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/scrapling_runner.py). Adapter interfaces and registry entries live in [adapters.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/adapters.py) and [source_registry.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/source_registry.py). The current registered production adapters are Greenhouse, Lever, Ashby, SmartRecruiters, Teamtailor, and Generic career page. Workday, Recruitee, Personio, BambooHR, Workable, iCIMS, SuccessFactors, and Oracle Taleo remain discovery stubs until their source-specific policy and parser work is complete.

## Current Scrapling Fetching Path

The scraper uses [fetchers.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/fetchers.py):

1. Static Scrapling `Fetcher` first.
2. Dynamic Scrapling `DynamicFetcher` only when the static response is empty or appears incomplete.
3. `StealthyFetcher` only when a source is explicitly configured for it and legally acceptable.
4. Captchas, login pages, paywalls, fake accounts, and private APIs are not bypassed.

The repository pins Scrapling `0.4.8`, whose static request API is `Fetcher.get()`. The wrapper also detects newer releases that expose `Fetcher.fetch()`, so the service stays compatible with both the pinned deployment and the newer submodule README.

The current working public-feed parsers are:

- Greenhouse Job Board API
- Lever Postings API
- Ashby public Job Postings API
- SmartRecruiters Posting API

These parsers read JSON through Scrapling, normalize each job, preserve the public application URL, rank keyword/location relevance, and return no listing when a feed is empty. They never manufacture a fallback job from a provider homepage.

## Deduplication

Deduplication should be layered:

- Exact URL match after canonicalization and removal of tracking parameters such as `utm_*`, `ref`, `source`, `gh_src`, and `lever-source`.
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
- Free: three saved sources, freely replaceable, manual scraping after a rewarded ad, no automatic three-hour monitoring.
- Pro: ten saved sources, no ads, automatic monitoring every three hours.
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
