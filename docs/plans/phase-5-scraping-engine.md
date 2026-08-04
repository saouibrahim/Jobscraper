# Phase 5: Scraping Engine — turn on the scraping half of the product

Written 2026-08-03, before any Phase 5 work. Follows the Stage 0 / user-gate convention
that Phases 1 and 2 actually used (`docs/plans/`), rather than the flat step lists of
Phases 3 and 4.

## Context

JobScraper sells itself as both an aggregator and a scraper. Today it is only an
aggregator. **Scrapling never HTML-scrapes in production.** Of 26 active catalog sources,
12 are pure APIs and 14 are ATS JSON endpoints fetched with Scrapling used as an HTTP
client. All `generic_career_page` sources sit `is_active=False` behind
`verification_status="verification_required"`.

Two findings change the shape of this work, both verified in the tree:

1. **The hard part already exists.** `jobscraper_scraper/fetchers.py` has
   `LayeredScraplingFetcher`, which already layers `Fetcher` → `DynamicFetcher` →
   `StealthyFetcher` with `headless=True, network_idle=True`. Playwright browsers are
   installed at build time via the `INSTALL_PLAYWRIGHT_BROWSERS=true` arg set in Phase 1.
   The JS-capable fetch path is built and shipped — it simply has no active source pointing
   at it. This phase is mostly activation and extraction, not new infrastructure.
2. **Robots.txt is not enforced anywhere.** `jobscraper_scraper/policy.py` is sixteen lines
   and checks one boolean, `policy.allowed`. There is no `robots.txt` fetch, no
   `RobotFileParser`, no crawl-delay handling. The 29% "robots disallow" figure from the
   probe is a *script's* judgement recorded in a report, not a runtime guarantee. Turning on
   HTML scraping without fixing this would be the single riskiest thing in the project.

Probe results over 191 non-restricted candidates (98 sampled): ~13% directly scrapeable
(Welcome to the Jungle, XING, karriere.at, Ausbildung.de), ~46% require JS, ~29% disallowed
by robots.txt, ~12% unreachable. LinkedIn, Indeed and Glassdoor are excluded deliberately —
they are `restricted` partner-application tracks, not oversights.

## Branch / rollback

Branch `phase-5/scraping-engine` off `main`. Every stage is independently revertible.
Source activation is data, not code — a bad source is switched off without a deploy.

---

## Stage 0 — Baseline (no behaviour change)

Measure before touching anything, so later claims about improvement are checkable.

1. Instrument one production run end to end: sources attempted, HTTP outcome per source,
   listings fetched, listings surviving the relevance filter, listings saved after dedup.
2. Record wall-clock and memory per source class (API vs ATS JSON), to have a baseline
   before any browser launches.
3. Write the numbers into this file. No code path changes.

**Exit:** a documented before-picture. Nothing user-visible.

### Stage 0 findings — static trace (2026-08-03)

**The pre-filter count is not "unreported", it is structurally unavailable.**
`scrapling_runner.py:849` has the signature:

```python
def _filter_jobs(self, jobs: list[RawJobListing], source: SourceConfig) -> list[RawJobListing]:
```

It takes N listings and returns only the survivors. All three call sites (lines 30, 35, 42)
are bare `return self._filter_jobs(...)`, so `len(jobs)` is discarded at the boundary and no
caller can ever recover it. Stage 1 is therefore not "surface an existing number" — the
number is thrown away before anything could surface it, and fixing it means changing the
return type and threading the count through three call sites up to the run record.

**`jobs_found` is misnamed.** It does not count jobs found. It is set from the length of the
*filtered* list, so a run that fetches 400 listings and keeps 3 reports `jobs_found: 3`.
Every "0 added" the user has ever seen was this. The honest pair is fetched *and* matched;
one of them has been quietly overwritten by the other.

**Relevance is computed twice per listing.** `_job_relevance` runs once inside
`sorted(key=...)` and again in the filtering comprehension — 2N evaluations where N would
do. Irrelevant at today's volumes with 26 API sources; it is on the hot path the moment HTML
scraping multiplies listing counts, so it gets fixed in Stage 1 while the function is
already open.

### Stage 0 findings — runtime baseline (2026-08-04)

`scripts/measure-scrape-baseline.py`, real fetches against the three no-credential public
sources, profile `keyword:developer` + `country:France` + `remote-allowed`:

| source | secs | peak MB | fetched | kept | dropped |
| --- | --- | --- | --- | --- | --- |
| remotive | 0.99 | 1.5 | 31 | 1 | 30 |
| remoteok | 1.67 | 1.0 | 100 | 0 | 100 |
| jobicy | 1.39 | 1.4 | 50 | 0 | 50 |
| **total** | **4.05** | | **181** | **1** | **180** |

**The filter discards 99% of what is fetched.** One listing survived out of 181.

This reframes the phase. The working assumption behind Phase 5 was that coverage is the
constraint — that the product needs more sources. The baseline says the constraint is
downstream: listings are arriving and being thrown away. Tripling the sources against a 99%
discard rate produces three times the work and roughly three listings.

**Fetching is cheap.** ~1.4 s and ~1.5 MB peak per source, so the current 26 sources cost
seconds, not minutes. There is no performance argument against fetching more. The argument
is that it would not help until the filter is understood.

**Read this honestly — one profile is not a survey.** These are remote-job boards that skew
heavily US, queried with a France location filter, so a high discard rate is *expected* and
partly correct behaviour. What is not obviously correct is 100% from two of the three
sources. Before drawing conclusions, this needs re-running across several profiles,
including a deliberately broad one (no location, generic keyword) to separate "the filter
is strict" from "the filter is broken".

### Filter diagnosis — the 99% is mostly the filter (2026-08-04)

`scripts/diagnose-relevance-filter.py` fetches once per source, then replays the **same**
listings through `_filter_jobs` under different tag sets, so any collapse is attributable to
the dimension added rather than to a different sample.

| probe | remotive | remoteok | jobicy | total |
| --- | --- | --- | --- | --- |
| no filters at all | 31/31 | 100/100 | 50/50 | **181** |
| keyword only: `developer` | 1/31 | 0/100 | 0/50 | **1** |
| keyword only: `engineer` | 16/31 | 3/100 | 12/50 | **31** |
| keyword + `remote-allowed` | 1/31 | 0/100 | 0/50 | 1 |
| keyword + `country:France` | 0/31 | 0/100 | 0/50 | 0 |
| keyword + `country:France` + remote | 1/31 | 0/100 | 0/50 | 1 |
| `country:France` only | 2/31 | 1/100 | 0/50 | 3 |
| `country:France` + `remote-allowed` | 22/31 | 15/100 | 17/50 | **54** |
| `city:Paris` only | 0/31 | 0/100 | 0/50 | 0 |

**The filter is not structurally broken.** It responds coherently to every dimension, and
location behaves correctly — `country:France` alone yields 3, adding `remote-allowed`
yields 54, which is exactly right for remote boards whose roles are not tied to France.

**Keyword matching is the defect, and it is a big one.** On the *same 181 listings*,
`developer` keeps **1** and `engineer` keeps **31**. A thirty-one-fold difference between
two words a job seeker uses interchangeably. Remote boards title roles "Software Engineer",
"Backend Engineer"; someone searching "developer" wants exactly those and sees almost
nothing. The match is literal substring — no stemming, no synonyms, no role families.

**Answering the question directly:** not the sources. A user's own words decide whether
they see 1 result or 31, and the difference is vocabulary, not availability. Adding sources
multiplies a number that keyword literalism is holding near zero.

**Second finding:** keyword AND location together collapse to ~0 in every combination. The
dimensions appear to intersect rather than rank, so precision in two dimensions at once is
near-fatal. Worth confirming — a scoring model that *ranks* rather than *excludes* is
likely the right shape.

**Sequencing consequence — confirmed, not proposed.** Fixing keyword matching precedes
activating new sources. It is now **Stage 1.5** and it comes before Stage 2.

### Stage 1.5 — DONE: role families (2026-08-04)

`ROLE_FAMILIES` in `scrapling_runner.py` groups words a seeker uses
interchangeably, applied after `ROLE_TOKEN_ALIASES` so it operates on canonical
tokens. The existing alias map only normalised *translations*
(`developpeur`→`developer`, `ingenieur`→`engineer`) and never related `developer`
to `engineer`, so they shared no token and scored zero.

Family matches score **below every literal tier** (8 and 6, against 20/14/10), so a
real match always outranks a near one. That is the "rank, don't exclude" shape the
Stage 0 diagnosis called for.

Re-run of `scripts/diagnose-relevance-filter.py`, same three sources, same 181 listings:

| probe | before | after |
| --- | --- | --- |
| keyword `developer` | 1 | **31** |
| keyword `engineer` | 31 | 32 |
| keyword + `remote-allowed` | 1 | **31** |
| keyword + `country:France` + remote | 1 | **21** |
| `country:France` only | 3 | 3 |
| `country:France` + `remote-allowed` | 54 | 54 |

The headline is not the 31× on `developer` — it is that `developer` (31) and
`engineer` (32) now agree. A seeker's vocabulary no longer decides whether they see
one result or thirty. Location rows are unchanged, so nothing was loosened that
should not have been.

Accepted cost, stated: "Sales Engineer" can now surface for a `developer` search,
scored low. That is a far better failure than a 99% discard rate, and the score
ordering keeps it beneath genuine matches.

**Stage 1.5 is now closed.** The per-source `limit=25` and the plan-based listing caps
landed in `748b0ec`; pagination and the listing lifecycle landed after it — see
"Stage 1.5 closed" below for the decisions and what shipped.

### Third finding: production asks each source for 25 listings

The 181 above is an artefact of the harness, which used `limit=100` against the three
no-credential sources. Two numbers matter more:

- **`remoteok` returned exactly 100** — it hit the harness cap, so it had more to give.
  `remotive` (31) and `jobicy` (50) returned less than asked and were not capped.
- **The job-search path hardcodes `limit=25`** — `router.py:1197` and `:1202`. That is the
  path a user actually triggers.

So the real production ceiling is 25 × active sources, not what the sources hold. Against
~19 catalog entries that is a few hundred listings fetched, then the keyword filter removes
most of what survives. Two independent ceilings compound: a low per-source ask, and a
literal keyword match.

Raising the limit is a one-line change and is *not* obviously correct on its own — more
listings through a 99% filter is mostly wasted fetch and storage. It belongs with Stage 1.5,
where the filter stops discarding good matches, and it wants the cost measured, since fetch
volume drives the DigitalOcean bill that Stage 5's gate turns on.

### Stage 1.5 also carries a product spec (user, 2026-08-04)

Plan-based listing limits, specified alongside the filter fix because the two share the
same code path. **Intent: the free tier should feel good but finite, so Pro is the obvious
upgrade — not broken.**

**Pro:** no 25-cap; target ~**200 listings** per search, **paginated 10 per page**.
**Free:** capped at **10 total**, and those 10 must be the **highest CV-correlation
scores** — the best matches, not the first ten found.
**Both:** a listing that is **saved or applied to leaves the main list** and lives in Saved
or Applied. The main list is only what the user has not acted on, and it drains as they work.

Not a config change, for four reasons:

1. The existing `limit=25` is *per source, at fetch time*. This spec caps *listings shown to
   a user*, post-aggregation and post-scoring — a different axis entirely.
2. "Best 10 by CV score" requires ranking across the whole run.
   `repo.score_jobs_for_current_profile` currently runs per source inside the loop, so a
   global top-10 does not exist yet.
3. Lifecycle removal touches the Application Tracker, which is **Pro-only** — so what
   "applied" means for a free user needs deciding.
4. Pagination needs an API contract (offset/limit or cursor); the listings view renders a
   single unpaginated table today.

**Ask before building:** is 200 per run or in total? Does the free 10 refresh per search or
per day? Can a free user mark "applied" without a tracker? Is dismissal from the main list
permanent?

### Stage 1.5 closed — decisions and what shipped (2026-08-05)

The four open questions above, answered by the user:

1. **200 is the total browsable**, not per run. `/v1/jobs` ranks and caps the tenant's whole
   stored set, so a new run re-ranks rather than adding a fresh allowance.
2. **The free ten re-rank on every read**, for the same reason. Not a per-day allowance.
3. **A free user cannot mark "applied", and gets no lifecycle at all.** The Application
   Tracker is Pro-gated, so half the lifecycle is unreachable for them, and a list that
   drained on save alone would read as listings going missing rather than as a queue being
   worked through. `LISTING_LIFECYCLE_PLANS = {"growth", "scale"}`.
4. **Dismissal is not permanent in principle** — but there is no un-save path in the UI
   today, so in practice nothing returns to the inbox yet. Noted as open, below.

**The cap counts the inbox, not the pool** (`_inbox_first` in `router.py`). This was the
non-obvious part. Capping the pool is self-defeating: a saved listing keeps its CV score, so
it holds its place in the top N forever and the inbox shrinks towards empty with no way to
refill — a Pro user who saved their best 200 would see an empty list and no remedy. Acting
on a listing has to free the slot it occupied. Actioned listings are still returned, uncapped
and outside the cap, because Saved and Applied render from the same collection: they are
moved, not hidden.

**Pagination is client-side**, over the already-fetched set. No offset/cursor contract was
added, because the API caps the payload at 200 rows anyway — a page-at-a-time contract would
buy nothing and cost a round trip per page. If the Pro cap ever rises much above 200 this
should become a server contract.

Two defects found and fixed while building:

- **Bookmarks never reached the UI's `stage`.** `composeDashboardData` derived every
  listing's stage purely from the Pro-gated kanban, so for a free tenant every listing was
  permanently `"new"` — saving showed only in local state and vanished on refresh. The
  server now reads bookmarks *and* applications when deciding what has been acted on.
- **`POST /v1/bookmarks` does not dedupe**, and the save control stayed live on an
  already-saved listing, so a second click wrote a second bookmark. Harmless until bookmarks
  became the record of what has been acted on.

**Still open, deliberately:** there is no un-save / un-apply path, so a listing cannot be
returned to the inbox once acted on. The lifecycle only runs one way today.

---

## Crawl policy decisions (user, 2026-08-04)

Settled for Stage 2:

1. **Honest identification.** A real User-Agent naming the bot with a contact URL.
2. **Crawl-delay honoured, capped at 5 seconds.** Longer requested delays are clamped.
3. **robots.txt is the sole gate.** A site whose robots.txt permits crawling is in scope,
   without a separate check of its Terms of Service.

On (3): I recommended requiring both, on the grounds that scraping against an explicit ToS
prohibition is the fact pattern behind most scraping litigation, and that a pre-launch
French company carries that risk badly. The user considered it and chose robots.txt alone.
Recorded so the decision is visible and revisitable, not to relitigate it — it is a business
risk call and it is theirs. Sites that block the honest User-Agent from (1) drop out
naturally.

---

## Stage 1 — Honest counts

Closes the last half-open Phase 4 bug (`docs/BACKLOG.md` §1.1). No legal or cost exposure,
so it goes first.

1. Carry a pre-filter fetched count on the run record.
2. Surface "N fetched, 0 matched your filters" with a link that widens them.
3. Distinguish *source returned nothing* from *filter discarded everything* — today both
   read as "broken" to the user.

**Exit:** a run that fetches and discards says so, with both numbers.

---

## Stage 2 — Robots and policy enforcement — **USER GATE**

The legal posture of the product. Must land before any HTML source is activated.

1. Fetch and cache `robots.txt` per host; honour `Disallow` and `Crawl-delay`.
2. Refuse disallowed fetches in the runner — not in a report, not by hand.
3. Identify honestly with a real User-Agent and a contact URL.
4. Per-host rate limiting and backoff.
5. Record the decision per fetch so a refusal is auditable after the fact.

**Gate:** the crawl policy is a legal position, and the compliance review already flags
scraping as an area needing counsel. Sign-off needed on: the User-Agent string, whether
`Crawl-delay` is honoured strictly, and whether ToS-prohibited-but-robots-allowed sites are
in or out. **My recommendation: strictly out.** Robots-allowed is not ToS-allowed, and the
difference is what separates a defensible crawler from a liability.

---

## Stage 3 — Extraction layer

1. A declarative per-source selector schema (title, company, location, URL, date, salary),
   stored as source config rather than code, so adding a site is data.
2. Extraction failure is a *typed* failure, not an empty list — see Stage 6.
3. Normalisation into the existing job model; reuse `normalization.py`.

**Exit:** one static site produces real listings in a test run.

---

## Stage 4 — Activate the verified-scrapeable tail — **USER GATE**

The ~13% that passed the probe and need no browser: Welcome to the Jungle, XING,
karriere.at, Ausbildung.de.

1. Re-verify each against Stage 2's live robots check — the probe is weeks old.
2. Write selectors, activate one at a time, watch Stage 6's health signal.
3. Keep `access_method` and `verification_status` honest per source.

**Gate:** which specific sites go live. This is a per-domain decision with a per-domain
legal answer, and it is yours.

---

## Stage 5 — Dynamic fetch for JS-heavy boards — **USER GATE (cost)**

The ~46% needing a real browser. `LayeredScraplingFetcher` already does this; the question
is what it costs.

1. Measure a real Chromium fetch on DigitalOcean: memory ceiling, wall-clock, concurrency
   before the component is starved.
2. Cap concurrency; queue rather than scale.
3. Reserve the browser path for sources that provably need it — a static fetch that works
   must never escalate.

**Gate:** headless Chromium at scale changes the DigitalOcean bill, and that number is a
direct input to the pricing study behind 14,98. Decide *after* Stage 5.1 produces real
figures, not before. It is entirely reasonable to stop at Stage 4 and ship.

---

## Stage 6 — Source health

The `arbeitsagentur`/`careerjet` bug proved this class of failure is invisible: both were
missing from `PUBLIC_FEED_ADAPTERS`, so they took the HTML path against JSON endpoints and
returned nothing, with no error.

1. Per-source success rate, last-success timestamp, consecutive-failure count.
2. A source returning zero for N consecutive runs is flagged, not silently retried forever.
3. Surface in the admin operations dashboard, which already exists.

---

## Stage 7 — Dedup and relevance under HTML load

Identity matching is already cross-source (`repository.py::_find_existing_job`). HTML
sources will stress it differently — same job, different formatting, no stable ID.

1. Test dedup with HTML and API results for the same posting.
2. Re-check the relevance filter against HTML-sourced text, which is noisier.

---

## Stage 8 — Final review — **USER GATE**

Against the Stage 0 baseline: coverage gained, cost added, sources active, health green.
Decide what ships.

---

## Success criteria

- A run produces listings attributable to the HTML path, from a source we are allowed to
  crawl and can prove we checked.
- "N fetched, 0 matched" is honest.
- A silently-broken source is visible within one run.
- Per-run cost is known, not assumed.

## Explicitly out of scope

LinkedIn, Indeed, Glassdoor. Auto-apply. Any site whose ToS prohibits automated collection,
regardless of what its robots.txt permits.
