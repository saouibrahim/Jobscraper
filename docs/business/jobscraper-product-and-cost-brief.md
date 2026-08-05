# JobScraper — Product, Entitlement, Technology and Cost Brief

**Written 2026-08-05. Every functional and entitlement claim below was read out of the
codebase at commit `75e12b5`, not from marketing copy.** Where the marketing copy and the
code disagree, both are shown and the discrepancy is flagged — those flags matter, because
a plan page that promises what the API refuses is a consumer-law problem, not a typo.

Cost figures are split into two clearly-marked classes: **provisioned** (the resource
sizes are read from `.do/app.yaml` and the live DigitalOcean API) and **list price** (read
from each vendor's published pricing page on 2026-08-05, and still to be reconciled against
the actual invoice). One figure — Clerk's per-MAU rate above the free tier — remains
unverified and is marked as such. Do not put a list-price figure into a financial model
without checking it against a bill.

This document serves three downstream readers. Sections 1–5 are the shared factual base.
Section 6 is the brief for the **business-intelligence / pricing agent**. Section 7 is the
brief for the **SaaS product-expertise agent**. Section 8 is the brief for the
**marketing agent**.

---

## 1. What JobScraper is, in one paragraph

JobScraper is a job-search automation and application-CRM SaaS. A user uploads a CV, states
what they are looking for (titles, locations, contract types, salary floor, exclusions), and
JobScraper continuously searches a catalogue of official job-board APIs and company ATS
endpoints on their behalf. Every listing it finds is scored against that user's CV, ranked
best-first, and delivered into a working inbox. Listings the user acts on — saves or
applies to — leave the inbox and move into a Kanban application tracker with six stages.
It is **France-first** (France Travail is the flagship connector; French contract vocabulary
— CDI, CDD, alternance, stage — leads the UI) with United Kingdom, United States, Germany and
remote-global coverage alongside. The product is bilingual FR/EN throughout.

The one-line positioning difference from a job board: a job board is a place you go to look.
JobScraper is a thing that looks for you, and grades what it finds against your actual CV.

---

## 2. Complete functionality inventory

This is every user-facing capability that exists in the tree. Read it as the raw material
for both the pricing model and the marketing narrative.

### 2.1 Onboarding and account

| Capability | What it actually does |
|---|---|
| **Sign-up / sign-in** | Handled by Clerk (hosted auth). Email + social. Redirects into `/app` on success. |
| **Setup wizard** (`setup-wizard.tsx`) | A three-step first-run: *essentials* (titles, locations, contract type), *CV* (upload), *scrape* (fire the first search). Deliberately shows only four French-market contract types (CDI / CDD / alternance / stage) rather than the full eleven-option taxonomy — a first run should not open with a taxonomy. |
| **Setup gate** (`setup-gate.tsx`) | Blocks the workspace until the essentials exist, so a user cannot reach an empty product and conclude it is broken. |
| **Product tour** (`product-tour.tsx`) | A guided, highlight-box walkthrough over Dashboard → CV Studio → Preferences → Listings → Tracker → Profile → Settings. Restartable at any time from Settings → Guidance. |
| **Legal acceptance gate** | Versioned Terms (`2026-06-07`) and Privacy (`2026-06-07`) acceptance, recorded per user. A version bump re-prompts. |
| **Account data deletion** | Self-service erasure endpoint (`DELETE /v1/profile/account`) — a GDPR right-to-erasure implementation, not just a support process. |
| **Bilingual UI** | Full FR/EN via `next-intl`, including all legal pages, emails and error copy. Prices format per-locale (`14,98 €` for a French reader, `€14.98` for an English one). |

### 2.2 CV Studio (`/app/resumes`)

The differentiator. Not a CV *builder* — a CV *analyser* that feeds the matching engine.

- **Upload and parse.** PDF/document upload to S3-compatible storage (Supabase Storage), text
  extraction, and a guard (`_ensure_resume_text_is_resume`) that rejects files that do not
  look like a CV — so a user cannot silently poison their own matching by uploading a cover
  letter or an invoice.
- **Automatic analysis** producing:
  - an **overall score** (0–100),
  - a **five-axis scorecard**: Impact, ATS-readiness, Clarity, Structure, Completeness — each
    scored independently from measurable features of the document (quantified-metric count,
    bullet count, extracted skill count, word count, section count, line count),
  - **extracted skills** and **inferred years of experience**,
  - **strengths and gaps** against the user's stated target titles,
  - **written improvement suggestions**, generated per weak axis.
- **Multiple CVs, capped at 3 per workspace** (`MAX_RESUMES_PER_TENANT = 3`) — applies to
  *every* tier including Pro. This is a cost control, not a plan differentiator, and it is
  currently invisible to the buyer.
- The analysed CV becomes the vector every listing is scored against.

### 2.3 Job preferences (`/app/job-preferences`)

The search brief. Fields: target titles (multi), target locations (multi, with a structured
country/city picker for FR/GB/US), remote preference, seniority, employment types, minimum
salary + currency, industries, skills, **excluded keywords**, and a visa-sponsorship-required
flag. Preferences drive which catalogue sources are eligible, what is fetched, and what
survives the relevance filter.

### 2.4 Sources and coverage

- **Curated source catalogue.** ~26 active sources. Two classes:
  - **Official job-board APIs**: France Travail (OAuth2, rate-limited to 8 req/s under the
    published 10/s quota), USAJOBS, Reed (UK), Arbeitsagentur (DE), Adzuna, Careerjet,
    Jooble, Arbeitnow, Remotive, RemoteOK, Jobicy.
  - **Company ATS endpoints**: Greenhouse boards (Cloudflare, Datadog, Stripe, GitLab,
    Twilio, MongoDB, Elastic), Ashby boards (Notion, Linear, OpenAI), Lever boards (Mistral,
    Qonto, 360Learning), Ashby (Alan).
- **Automatic location-based source selection.** The user never picks a board; stating
  "Lyon, France" selects the France-relevant catalogue entries automatically.
- **Restricted-source register.** LinkedIn, Indeed and Glassdoor are catalogued as
  `restricted` with the full partner-application path recorded (authorization URL, docs URL,
  terms URL, and the exact six-to-seven-step approval sequence for each). These are a
  deliberate compliance posture, not a coverage gap — the product will not scrape them
  without a signed agreement.
- **Custom sources.** Users may add their own source URLs. **Pro-gated**
  (`_require_source_management`).
- **Scraping stack.** A layered fetcher (`Fetcher` → `DynamicFetcher` → `StealthyFetcher`,
  headless, network-idle) with Playwright browsers installed in the scraper image. **Note:
  the JS-rendering layer is built and shipped but has no active source pointing at it —
  today all 26 active sources are APIs or ATS JSON.** Turning it on is Phase 5, Stage 2+,
  and is gated behind implementing robots.txt enforcement, which does not yet exist.

### 2.5 Search execution

- **Manual search** ("Start scraping") — runs the full configured coverage on demand, with a
  live progress surface (`jobs_fetched`, `current_source`, `coverage_count`).
- **Scheduled/automatic monitoring** — a cron-secret-protected endpoint sweeps due sources on
  each tenant's cadence. Catalogue sources — the ones every user actually gets — default to
  **180 minutes (every 3 hours)**, which is what the pricing page advertises; user-added
  custom sources default to daily. Both are configurable 15 minutes – 7 days. **The
  scheduler explicitly skips `starter` tenants** — automatic monitoring is the single
  hardest Pro gate in the system.
- **Per-source fetch budget** — plan-aware: 40 listings/source on Free, 120 on Pro.
- **Relevance filtering, role-family matching, deduplication and normalisation** across
  sources, so the same role from three boards arrives once.
- **CV scoring per listing** — a weighted blend (70% skill match, 30% overall overlap)
  producing `ai_score`, which is the sort key everywhere in the product.
- **Rewarded-ad gate on Free.** Free scrape starts can be gated behind a short rewarded video
  ad (Google ad unit), with a server-verified reward token, a minimum watch time, a credit
  TTL, and a cap of **3 ad-supported starts per 24 hours**. **This is fully built but
  currently switched off by feature flag in production** (`REWARDED_ADS_ENABLED` /
  `REWARDED_ADS_LIVE` both default false). It is a revenue lever sitting unused.

### 2.6 Listings inbox (`/app/listings`)

- **Ranked, CV-scored listing table** with title, company, location, remote flag, employment
  type, salary range + currency, tags, posted date, discovered date and match score.
- **Pagination, 10 per page.**
- **The draining inbox.** When a listing is saved or moved into the tracker it *leaves* the
  inbox and lives in Saved or Applied instead. The visibility cap counts the inbox, not the
  pool — so acting on a listing frees the slot it occupied and the inbox refills. **Pro-only**
  (`LISTING_LIFECYCLE_PLANS = {"growth", "scale"}`).
- **Free tier sees its 10 best-matching listings**, ranked by CV score — not the first ten
  found. The design intent is stated in the code: *"a wall reads as broken, a curated ten
  reads as a preview."*
- **Pro sees up to 200**, CV-ranked and paginated.
- **Bookmarks / saved listings** with a 24-hour "this saved role has been waiting" reminder.

### 2.7 Application Tracker (`/app/applications`) — **Pro only**

A six-stage Kanban CRM: **wishlist → applied → screening → interview → offer → rejected**,
with per-application notes (2,000 chars). Hard-gated at the API by
`_require_application_tracker`; a Free tenant receives a 403.

### 2.8 Dashboard and analytics

`GET /v1/analytics/overview` returns: total jobs discovered, total sources, total scrape runs,
total bookmarks, total saved searches, total applications, **jobs discovered in the last
7 days**, saved-search alert count, and **applications broken down by stage**. Rendered as a
progress snapshot with listings/applications trend bars plus a next-best-action insight panel.

### 2.9 Saved searches

Named, filtered, re-runnable searches with an **alert toggle and alert frequency**, tracking
`matched_jobs` and `last_run_at`. The API and data model are complete. **There is no sidebar
entry and no dedicated page for this** — it is a fully-built capability with no front door.

### 2.10 Email lifecycle

Transactional and lifecycle email via Resend, bilingual, idempotency-keyed: `welcome`,
`welcome_pro`, `preferences_incomplete` (nudges a stalled setup), `first_scrape_completed`,
`new_jobs_found`, `scrape_failed`, and **`weekly_job_summary` — sent to paying tenants only**.

### 2.11 Settings, profile, privacy

Appearance (light/dark), guidance (restart tour), email-notification and saved-job-reminder
controls, cookie/consent preferences (analytics and advertising storage, separate from
essential storage), account settings, billing panel, and self-service data deletion.

### 2.12 Billing

Stripe Checkout for upgrade, Stripe Customer Portal for invoices/cancellation, and a webhook
that reconciles subscription state onto the tenant. Plus an **owner-only testing control**
that flips the owner's own workspace between Free and Pro without touching Stripe.

### 2.13 Admin / platform-operator surface

Not customer-facing, but real product: an operations overview (users, revenue, AI usage,
email queue, errors, ad performance), a global AI-provider control (provider, model, key,
self-hosted base URL, live connectivity test), source-catalogue management, deployment
readiness checks, and an email-queue processor.

### 2.14 Built but not exposed to users

Worth knowing, because these are near-zero-cost additions to the plan sheet:

1. **Cover-letter drafting** — `POST /ai/cover-letter` exists and works in the AI service. No
   UI, no API-gateway route, no plan entitlement.
2. **Saved searches with alerts** — complete API, no page.
3. **Rewarded ads** — complete, flag-disabled.
4. **A third paid tier, `scale`** — exists in the enum, has a Stripe price-ID slot, and is
   wired through every limit table with **exactly the same limits as `growth`/Pro**. It is
   not sold and, as configured, would deliver nothing extra.
5. **JS/browser scraping** — infrastructure shipped, no active source using it.

---

## 3. Free vs Pro vs Enterprise — the code-verified entitlement matrix

Internal plan names: `starter` = **Free**, `growth` = **Pro**, `scale` = unsold third tier.

| Capability | Free (`starter`) | Pro (`growth`) | Enterprise |
|---|---|---|---|
| **Price** | €0 | **€14.98 / month** | Custom (sales-led) |
| **Listings visible per search** | **10**, the best-matching by CV score | **200**, CV-ranked, paginated 10/page | Custom |
| **Draining inbox** (saved/applied leave the list) | ✗ | ✓ | ✓ |
| **Application Tracker** (6-stage Kanban CRM) | ✗ — API returns 403 | ✓ | ✓ |
| **Automatic monitoring** | ✗ — scheduler skips Free tenants | ✓ **every 3 hours** (15 min – 7 days configurable) | ✓ |
| **Manual searches** | ✓, gated by rewarded ad when ads are live | ✓ unlimited | ✓ |
| **Rewarded-ad gate / ad-free** | 3 ad-supported starts / 24 h *(feature currently off)* | Ad-free | Ad-free |
| **Per-source fetch budget** | 40 listings/source | 120 listings/source | 120+ |
| **Custom sources** | ✗ — Pro-gated | ✓ | ✓ |
| **Curated source catalogue** | ✓ full | ✓ full | ✓ + custom coverage |
| **CV upload, analysis, 5-axis scorecard** | ✓ | ✓ | ✓ |
| **CV-to-job match scoring** | ✓ | ✓ | ✓ |
| **CV storage limit** | 3 | **3** | 3 |
| **Bookmarks / saved listings** | ✓ | ✓ | ✓ |
| **Saved searches + alerts** *(API only, no UI)* | ✓ | ✓ | ✓ |
| **Analytics dashboard** | ✓ | ✓ | ✓ |
| **Weekly job-summary email** | ✗ | ✓ | ✓ |
| **Lifecycle/transactional email** | ✓ | ✓ | ✓ |
| **Product tour, themes, i18n** | ✓ | ✓ | ✓ |
| **Support** | Standard (contact form) | Priority *(advertised; no separate SLA implemented)* | Custom + priority onboarding |
| **Shared workflows / admin controls** | ✗ | ✗ | Advertised, **not built** |

### 3.1 Discrepancies the BI agent must know about

These are real, in the tree today:

1. **Currency ambiguity.** `lib/pricing.ts` advertises **€14.98 EUR** and its own comment
   states the figures are *provisional*, that Stripe is the authority at checkout, and that a
   mismatch between the two "is a consumer-law problem rather than a cosmetic one." The
   advertised price is a hardcoded constant, **not read from the live Stripe Price**. Any
   pricing recommendation must be executed in both places simultaneously.
2. **A €15 price point was previously advertised on `/pricing` while the in-app billing panel
   said €49** — a 3× discrepancy on the same product, since fixed. It suggests the €14.98
   figure was never the output of a pricing exercise.
3. **Pro's CV limit equals Free's** (3). There is no storage or volume ladder at all.
4. **"Priority support"** is advertised on the Pro card but there is no ticket priority, no
   SLA, and no separate queue in the code. It is a promise with no mechanism.
5. **Enterprise advertises "shared workflows" and "admin controls"** — neither exists. There is
   no team/seat model, no shared workspace, no role management beyond a platform-admin flag.
   Enterprise is currently a contact form, not a product.
6. **The `scale` tier** has Stripe plumbing and identical limits to Pro. Either give it real
   limits or remove it.
7. **Rewarded ads are off.** Free's advertised "3 ad-supported scrape starts per 24 hours" is
   not currently enforced *or* monetised. Free users today get unlimited manual searches.
8. **Seats exist in the checkout model** (`seats: 1–500`) but nothing in the product is
   multi-seat. B2B revenue has a data model and no user experience.

---

## 4. Technology stack

### 4.1 Application architecture

Four deployable units plus managed services.

**Frontend — `apps/web`**
- Next.js (App Router) + React + TypeScript
- Tailwind CSS with a checked design-token system (`scripts/check-design-tokens.mjs` fails the
  build on token drift)
- `next-intl` for FR/EN
- Radix-based UI primitives, Lucide icons, custom motion primitives
- Deployed on **Vercel** (project `jobscraper`, prod `jobscraper-omega.vercel.app`; the apex
  `jobscraper.app` is owned but not yet connected — that is Phase 9)
- One Vercel cron: daily demo-link health check (`0 5 * * *`)

**API service — `services/api`** (Python, FastAPI)
- The gateway and the entitlement authority. All plan gating lives here.
- Stripe billing, Clerk JWT verification, S3 storage, email queue, admin operations
- Public on `:8000`, custom domain **api.jobscraper.app**

**Scraper service — `services/scraper`** (Python, FastAPI)
- Scrapling with a layered `Fetcher` → `DynamicFetcher` → `StealthyFetcher` strategy
- Playwright browsers installed at image build
- Per-platform adapters, normalisation, deduplication, source discovery, policy engine
- Internal only, `:8010`

**AI service — `services/ai`** (Python, FastAPI)
- CV parsing, CV analysis, job scoring, cover-letter drafting
- Provider-agnostic: OpenAI / Anthropic / Mistral / DeepSeek / custom OpenAI-compatible base URL
- **Production config: OpenAI, `gpt-4o-mini`**
- Local deterministic scoring fallback so scoring never hard-fails on provider outage
- Internal only, `:8020`

### 4.2 Infrastructure and managed services

| Layer | Service | Detail (as provisioned) |
|---|---|---|
| Web hosting | **Vercel** | Team `team_3Nw0yFuwvqaNcRtfEXjDPMuw`, project `jobscraper` |
| Backend hosting | **DigitalOcean App Platform** | App `jobscraper`, region **LON**, deploy-on-push from `main` |
| — api component | DO | `apps-s-1vcpu-1gb` × 1 |
| — scraper component | DO | `apps-s-1vcpu-2gb` × 1 (larger: it runs browsers) |
| — ai component | DO | `apps-s-1vcpu-0.5gb` × 1 |
| Cache / rate-limit / queue | **DO Managed Valkey 8** | `db-s-1vcpu-1gb`, 1 node, lon1, VPC-firewalled to the app only |
| Database | **Supabase PostgreSQL** | Project `oqrzqsxlqsjsjcqflqww`, eu-west-1, **currently free tier — which pauses a project after one week of inactivity** |
| File storage | **Supabase Storage** (S3-compatible) | Bucket `jobscraper-cvs` |
| Authentication | **Clerk** | JWKS-verified JWTs; dev instance `needed-viper-68.clerk.accounts.dev` |
| Payments | **Stripe** | Checkout + Customer Portal + webhooks |
| Error monitoring | **Sentry** | All four services; 10% trace sampling; `send_default_pii = false`; release tracking by commit SHA; a PII scrubbing layer (`sentry-privacy.ts`) |
| Transactional email | **Resend** | Bilingual templates, idempotency-keyed queue |
| Product analytics | **Google Analytics** + a first-party event allowlist | Allowlist is deliberately tiny: `upgrade_clicked`, `ad_modal_opened`, `ad_closed` |
| Advertising | **Google rewarded video ads** | Built, flag-disabled |
| Ops alerting | **Discord webhooks** | Separate support and error channels |
| Job data | France Travail, USAJOBS, Reed, Adzuna, Jooble, Careerjet, Arbeitsagentur + Greenhouse/Ashby/Lever ATS endpoints | All free/free-tier APIs today |

Also present in the repo but **not in the production path**: RabbitMQ + Celery, OpenSearch,
Weaviate/Pinecone, MinIO, and Kubernetes manifests. These are local-development compose
services and forward-looking architecture, and they should **not** be costed as live spend.

### 4.3 Engineering quality gates

`npm run check` runs, and CI enforces: frontend metadata check, auth-integration check,
design-token check, ESLint across all workspaces, TypeScript typecheck across all workspaces,
Python syntax check, Python test suite. Worth a line in any technical due-diligence section.

---

## 5. Cost structure

### 5.1 Fixed monthly infrastructure

**Provisioned sizes are verified from `.do/app.yaml` and the DigitalOcean API. Prices below
were read from the vendors' published pricing pages on 2026-08-05 — they are list prices,
still to be reconciled against actual invoices, but they are not recalled from memory.**

| Line item | Provisioned | Published price | Included transfer |
|---|---|---|---|
| DO App Platform — api | `apps-s-1vcpu-1gb` × 1 | **$10 /mo** | 100 GiB |
| DO App Platform — scraper | `apps-s-1vcpu-2gb` × 1 | **$25 /mo** | 200 GiB |
| DO App Platform — ai | `apps-s-1vcpu-0.5gb` × 1 | **$5 /mo** | 50 GiB |
| **DO App Platform subtotal** | 3 components | **$40 /mo (≈ €37)** | 350 GiB |
| DO Managed Valkey | `db-s-1vcpu-1gb`, 1 node | **$15 /mo** | — |
| **DigitalOcean total** | | **$55 /mo** | |
| Supabase (DB + Storage) | **Free tier today** | $0 now; **Pro from $25 /mo** (8 GB DB, 100 GB storage, 250 GB egress included) | |
| Vercel | Team project | Hobby $0 — **but Hobby is explicitly "personal, non-commercial use"**; Pro is **$20 per developer seat /mo** | |
| Clerk | — | Free to 10,000 MAU, then ~$25 /mo + per-MAU *(the one figure here still unverified)* | |
| Sentry | 4 projects, 10% sampling | Developer $0 (5,000 errors, 1 user) / Team **$26 /mo** annual (50,000 errors, unlimited users) | |
| Resend | — | Free $0 (3,000/mo **and capped at 100/day**) / Pro **$20 /mo** (50,000) | |
| Domain `jobscraper.app` | — | ~$15–20 /year | |

**Today, pre-launch, with free tiers in use: ~$56 / month** — which is essentially the
DigitalOcean bill alone.

**At launch, with the free tiers that cannot survive production replaced** (Supabase Pro,
Vercel Pro, Sentry Team, Resend Pro): **~$147 / month.**

Three notes the model should carry:

- **The DO App Platform line alone is $40/mo ≈ €37**, which is the figure most likely to be
  remembered from the dashboard. The **Managed Valkey cluster is a separate $15/mo line**,
  created 2026-07-31, so it may not appear on a full month's invoice yet. Total DO spend is
  $55/mo, not $40.
- **Supabase Free pauses a project after one week of inactivity.** For a product whose whole
  premise is running unattended every three hours, a paused database is an outage. Supabase
  Pro is a launch prerequisite, not an upgrade.
- **Resend's free tier is capped at 100 emails/day**, not just 3,000/month. With seven
  lifecycle templates firing per user, that ceiling arrives at a few hundred active users —
  well before revenue would justify it.

### 5.2 Variable cost — the part that actually scales

This is where unit economics live, and it has three drivers:

1. **AI inference.** OpenAI `gpt-4o-mini` at roughly $0.15 per million input tokens and $0.60
   per million output tokens *(list price, verify)*. Consumed by: CV analysis (capped at
   12,000 input chars, 1,200 output tokens per analysis) and per-listing CV scoring. **CV
   scoring is the volume driver — it runs once per surviving listing per run.** A Pro user on
   3-hour monitoring gets 8 runs/day; at 120 fetched per source across several sources, this
   is the dominant marginal cost per Pro seat and the BI agent must model it explicitly.
2. **Scraper compute.** DO CPU-seconds. Today all sources are API/JSON so this is cheap; once
   Phase 5 activates browser-based scraping, per-run cost rises sharply — a headless Chromium
   page load is orders of magnitude more expensive than a JSON fetch. The 40-vs-120 fetch
   split between Free and Pro exists precisely to stop DO CPU being spent on listings a Free
   user will never see.
3. **Stripe fees.** ~1.5% + €0.25 for European cards, ~2.9% + $0.30 for US cards, plus ~0.5%
   Stripe Billing on recurring revenue *(list prices, verify)*. **On a €14.98 price point,
   a European card costs roughly €0.47–0.55 all-in, which is about 3.3–3.7% of gross.** That
   is a meaningful drag at this price and is an argument for an annual plan.

Job-data APIs are all currently free or free-tier. That is a strategic dependency, not a
permanent cost of zero: France Travail, Reed and Adzuna can all change terms.

### 5.3 Costs that are not yet being paid but will be

- Supabase Pro (mandatory pre-launch, as above)
- A legal entity, and the legal review itself — `docs/legal/` records a completed FR/UK/US
  compliance review whose remediation has been deliberately deferred to a final phase
- Partner-programme costs or revenue shares if LinkedIn/Indeed/Glassdoor access is ever pursued
- Customer support labour — the only real cost of the advertised "priority support"

---

## 6. Brief for the business-intelligence / pricing agent

You have, above, a complete and code-verified feature and entitlement matrix, an
infrastructure inventory with provisioned sizes, and a cost structure split into fixed and
variable. Build the business plan and the pricing evaluation from those. Specific things to
weigh:

**On the price point.** €14.98/month appears never to have been derived — the code comment
calls it provisional and records that it was recently in conflict with a €49 figure shown to
signed-in users. Treat it as an open question, not a constraint. Note that Stripe fees consume
3.3–3.7% of gross at this price and that there is no annual plan, so churn is monthly and
cash is unamortised.

**On what Pro actually buys.** Reduced to essentials, Pro sells four things: **200 listings
instead of 10**, **automatic monitoring every 3 hours instead of nothing**, **the Application
Tracker**, and **a working inbox that drains**. The code's own comment is the sharpest
statement of the risk: before the listing cap existed, *"Pro was 'the same product with fewer
restrictions', which is a weak thing to charge for."* Assess whether four items justify the
ask, and whether the ceiling (200) is generous enough to feel unlimited or stingy enough to
annoy.

**On the gaps that are revenue decisions.** Section 3.1 lists eight. The three with the
largest financial consequence: Enterprise is advertised but not built (no seats, no shared
workspace, no admin controls) while the checkout model already accepts 1–500 seats; the
`scale` tier is plumbed but delivers nothing extra; and rewarded ads are fully built but
switched off, which means the Free tier currently monetises at exactly zero and imposes no
usage friction at all.

**On unit economics.** Model marginal cost per Pro seat from the CV-scoring volume in §5.2.1 —
8 automated runs/day × 120 per source × source count, times the per-listing scoring token
cost. That number, against €14.98 less ~3.5% Stripe, is the gross margin. It is the single
most important figure in the plan and it is computable from the constants in this document.

**On the Enterprise line.** "Schools, academies, training centres, and placement teams" is the
stated target. That is a genuinely different product — multi-seat, cohort-oriented,
administrator-visible — and none of it exists. Cost it as new build, not as a price tier.

---

## 7. Brief for the SaaS product-expertise agent

**The problem to solve.** The workspace sidebar has seven entries: Dashboard, Preferences,
CV Studio, Listings, Application Tracker, Profile, Settings. Of those, only *one* — the
Application Tracker — is Pro-gated. A Free user opening the product sees a nav bar that is
already 6/7 available to them, which makes Pro look like a volume increase rather than a
different product. The ask is to design capabilities that (a) make the Pro sidebar visibly
richer and (b) make the Free sidebar visibly incomplete in a way that creates desire rather
than resentment.

**Start with what is already built and unexposed** — these are the cheapest wins available and
they are listed in §2.14:

- **Cover-letter drafting.** The AI endpoint exists and works. It has no UI, no gateway route,
  and no entitlement. A "Cover Letters" sidebar entry, Pro-gated, is close to free to ship and
  is the single most requested adjacent capability in this category of product.
- **Saved searches with alerts.** Complete API — named searches, filters, alert toggle, alert
  frequency, match counts, last-run timestamps — with no page and no nav entry. An "Alerts" or
  "Watchlists" entry is a UI-only build.
- **Rewarded ads.** Built, flag-disabled. Turning them on gives Free a real friction point and
  the first non-subscription revenue line.
- **The `scale` tier.** Already plumbed through every limit table. If a third tier is wanted,
  it needs limits, not code.

**Then design what is genuinely missing.** Read the entitlement matrix in §3 and the
capability inventory in §2 first, so nothing you propose duplicates something already there.
Areas where the product has data but no feature: it knows every application's stage and
timestamps but has no interview scheduling, no follow-up reminders beyond a 24-hour saved-job
nudge, and no per-company history. It analyses CVs on five axes but cannot tailor a CV to a
specific listing. It scores listings but never explains the score to the user. It has a
six-stage funnel per user but no outcome analytics across it.

**Constraints you must respect.** Every gate is enforced server-side in
`services/api/app/api/v1/router.py`, so any new entitlement belongs there, not in the UI.
The three-CV cap is a cost control that currently applies to Pro too — raising it for Pro is a
free-feeling upgrade with a real storage cost. Anything you add that calls the AI service adds
marginal cost per user per run; say so explicitly for each proposal, because §5.2 shows AI
inference is already the dominant variable cost.

**The design principle already established in the code, worth keeping.** The Free tier shows
the *ten best* matches, not the first ten — "a wall reads as broken, a curated ten reads as a
preview." Whatever you propose for Free should follow that rule: show the product working
beautifully, just not much of it.

---

## 8. Brief for the marketing agent

**The product, positioned.** JobScraper searches for jobs while you are not looking, and grades
everything it finds against your actual CV. A job board is a place you go. JobScraper is a
thing that works for you — every three hours, across France Travail, Reed, Adzuna, USAJOBS,
Arbeitsagentur and the careers pages of companies like Stripe, Notion, OpenAI, Qonto and
Mistral — and hands you a ranked shortlist plus a CRM to run the applications through.

**The audience, in order of fit.**
1. **French active job seekers**, primarily white-collar, in Paris, Lyon, Nantes, Toulouse,
   Lille and Bordeaux. The product speaks their vocabulary natively — CDI, CDD, alternance,
   stage — and France Travail is a first-class connector, not an afterthought. This is the
   sharpest wedge available and it is currently under-exploited in the messaging.
2. **UK and US job seekers**, served by Reed, Adzuna and USAJOBS.
3. **Remote-first candidates**, served by Remotive, RemoteOK, Jobicy and Arbeitnow.
4. **Tech candidates specifically**, because the ATS connectors are Greenhouse/Ashby/Lever —
   which is to say the careers pages of exactly the companies engineers and PMs want.
5. **Institutions** — schools, academies, training centres, placement teams. **Caution: the
   Enterprise offer is not built.** Market it as a conversation, never as a product.

**The three strongest true claims.** Use these; they are all verifiable in the product.
- *It reads your CV, then ranks every job against it.* Not keyword matching — a five-axis CV
  analysis (Impact, ATS-readiness, Clarity, Structure, Completeness) with a score, extracted
  skills, identified gaps and written improvement suggestions, and then a per-listing fit score.
- *It runs every three hours, without you.* Continuous monitoring across a curated catalogue,
  automatically selected from where you said you want to work.
- *An inbox that empties.* Save it or apply to it and it leaves the list. The list is a queue
  to be worked, not an archive to be scrolled. That is a real and unusual product behaviour and
  it deserves to be shown, not described.

**Two claims that are quietly excellent trust material.** JobScraper refuses to scrape
LinkedIn, Indeed and Glassdoor without a signed partner agreement, and it has the full approval
path documented for each. It ships self-service account deletion, versioned consent, granular
cookie controls and PII scrubbing in its error monitoring. In a category with a reputation for
grey-area scraping, "we do this properly" is a differentiator — and it is true here.

**What you must not claim.** Do not promise the Application Tracker to Free users — the API
returns 403 and the pricing page was already corrected once for exactly this. Do not describe
"priority support" as an SLA; no mechanism exists. Do not sell Enterprise features. Do not
imply the product scrapes LinkedIn or Indeed. Do not state a price without checking
`apps/web/lib/pricing.ts` against the live Stripe Price on the day the campaign ships — the
code itself warns that these can drift and that a drift is a legal problem.

**Assets that already exist to build a campaign on.** A live interactive landing demo
(`landing-demo.tsx`) showing the product filtering real-shaped listings across France, the US
and the UK; a fully bilingual FR/EN site; complete legal pages; and a guided product tour that
can be recorded as a walkthrough. Every campaign surface can be shipped in French and English
from day one, which for a France-first product is the whole game.

**Positioning tension to resolve.** Free is currently very generous — 10 CV-ranked listings,
full CV analysis, unlimited manual searches (the ad gate is switched off), bookmarks and
analytics. That makes acquisition easy and conversion hard. The campaign should lean into the
Free tier as the hook without ambiguity, and make the Pro promise about *time and continuity* —
"it keeps looking while you sleep" — rather than about quantity, because quantity is the
weaker of the two arguments.
