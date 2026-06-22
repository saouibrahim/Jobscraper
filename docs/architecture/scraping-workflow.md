# Scraping Workflow Design

## Automatic Coverage Lifecycle

1. The owner maintains a global `source_catalog` containing executable public job sites, adapter IDs, policy configuration, required environment variables, and country/city/region tags.
2. The user saves target roles, countries or cities, skills, remote preference, and CV selection in Preferences.
3. The user opens Listings and clicks `Start scraper`; Free users complete the rewarded-ad step there when it is enabled.
4. The API matches all active, configured catalog entries that cover at least one saved target location.
5. City-tagged company boards run only for matching cities. Country-wide APIs can cover every selected city in their country.
6. The API creates or refreshes hidden tenant execution records and creates a `job_search_run`.
7. Scraper service receives one execution request at a time, validates policy, and uses an official API adapter or Scrapling to fetch/extract listings.
8. Listings must match a target role in the title and the requested city, region, country, or allowed remote policy before they are saved.
9. API normalizes, deduplicates, saves, and scores jobs as soon as each job site returns.
10. Listings polls `/v1/job-search/runs/{run_id}/listings` and refreshes the inbox while the run continues.
11. Final run status becomes `completed`, `completed_with_errors`, `failed`, or `cancelled`.
12. Pro and Enterprise execution records are eligible for recurring checks every three hours by default. Free users start manual runs through the rewarded-ad flow.

## Market Coverage Strategy

Sources remain an internal reliability boundary. Customers do not choose, save, configure, or delete them. A catalog entry is executable only when JobScraper has a working connector and every required owner credential is configured.

Each connector has two identities:

- `connector:<id>` identifies the exact source, such as the Mistral AI Lever board.
- `adapter:<id>` identifies the parser, such as `lever`, `ashby`, or `adzuna`.

This prevents different companies using the same ATS from collapsing into one execution record.

The launch catalog is curated for France, the United Kingdom, and the United
States. It currently includes:

- France Travail when its API credentials are configured.
- Adzuna when its API credentials are configured.
- Reed for United Kingdom searches when its Jobseeker API key is configured.
- USAJOBS for United States federal roles when its credentials are configured.
- Mistral AI public Lever postings.
- Qonto public Lever postings.
- Alan public Ashby postings.
- 360Learning public Lever postings.

APEC and Welcome to the Jungle are not currently returned as executable sources because JobScraper does not yet have production-ready adapters for them. They can be reintroduced only after a connector and live smoke test are added.

The catalog also contains researched future-market sites. Those candidates
remain inactive until access-policy, parser, job-detail URL, and relevance
checks pass. The active launch layer includes the configured France, UK, and US
APIs, Jooble when configured, public remote APIs, and verified global employer
ATS feeds.
See `docs/research/job-source-market-inventory.md`.

Restricted catalog entries require both a written permission reference and a
source-specific approved API/feed/export adapter. The API rejects attempts to
activate them through the generic browser connector.

Preferences store canonical target locations as either a whole country (`France`) or a specific city (`Paris, France`). A catalog entry can carry several city tags. A city-tagged company board is not used for a different city merely because both are in the same country; country-wide APIs omit city restrictions.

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

The service scaffold starts with a generic Scrapling runner in [scrapling_runner.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/scrapling_runner.py). Adapter interfaces and registry entries live in [adapters.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/adapters.py) and [source_registry.py](A:/codeProjects/Jobscraper/services/scraper/app/jobscraper_scraper/source_registry.py). Public company-board parsers cover Greenhouse, Lever, Ashby, SmartRecruiters, Teamtailor, and generic career pages when a real employer board is known. Official or documented API adapters cover France Travail, USAJOBS, Adzuna, Reed, and Jooble. Unsupported provider stubs are not shown as customer choices.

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
- France Travail API
- USAJOBS API
- Adzuna API
- Reed Jobseeker API
- Jooble REST API

The normalization stage classifies work types from French and English titles,
descriptions, and API fields. Supported classifications include
internship/stage, apprenticeship/alternance, permanent/CDI, fixed-term/CDD,
temporary/interim, full-time, part-time, contract, freelance, and volunteer.

Broad API sources issue separate searches for up to three target roles. A
single selected work type adds a market-aware qualifier (`stage` or
`alternance` in France, `internship` or `apprenticeship` in English-speaking
markets). Results are then merged, deduplicated, and passed through the strict
title, location, and normalized work-type filters.

La Bonne Alternance is excluded from commercial execution because its official
API documentation limits the data service to non-profit use and forbids
commercial resale or charging candidates for access. It requires a separate
written agreement before it can be activated in this SaaS.

Company-board parsers read JSON through Scrapling. Official-source adapters use
their documented HTTP APIs. Both paths normalize each job, preserve the public
application URL, enforce role/location relevance, and return no listing when a
source is empty. They never manufacture a fallback job from a provider
homepage.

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
- Free: automatic matching across configured market coverage, manual scraping after a rewarded ad when enabled, no automatic three-hour monitoring.
- Pro: the same automatic market matching, no ads, automatic monitoring every three hours.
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
