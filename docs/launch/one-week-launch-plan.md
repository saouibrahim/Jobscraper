# JobScraper — 1-Week Launch Plan (Linear-ready)

_Generated 2026-07-13. Refreshed 2026-08-03: the DigitalOcean migration that this plan
listed as a post-launch epic has already happened, so every Railway reference below is
now wrong and has been corrected._

_Current stack: Vercel (web) + **DigitalOcean App Platform** (api, ai, scraper — London
region, `api.jobscraper.app`) + Supabase + Clerk + Stripe + Sentry._

## Context: business model verdict

**Keep the current model — it's sound and competitive.** Today it is freemium + rewarded ads + $15/mo Pro + custom Enterprise:

- **Free ($0):** location coverage, 3 ad-supported (rewarded-ad) scrape starts/day, CV matching, inbox pipeline, manual search.
- **Pro ($15/mo):** automatic monitoring, broader coverage, no ads, CV scoring, priority support, Application Tracker.
- **Enterprise (custom):** seats, shared workflows, admin controls.

Against the 2026 market ($6–$40/mo; Jobright $30, FastApply $14–49, LazyApply $99–999/yr), $15 Pro is well-positioned at the low-mid. Three targeted tweaks (not a rewrite):

1. **Add an annual Pro price** (e.g. ~$120/yr). Most competitors lean annual; it lifts LTV and cash-up-front. You already have the Stripe plumbing (starter/growth/scale) — just add a second price ID for growth.
2. **Launch offer:** founding-user discount / promo code (Checkout already has `allow_promotion_codes: true`) to drive early conversion.
3. **Positioning = your moat, not your price.** You don't auto-apply (compliant, public-source only), so don't fight the "apply to 500 jobs" bulk tools. Lead with what they can't match: **native France/EU support — France Travail, alternance/stage/CDI/CDD, French + English**. Launch France-first, then UK/US.

---

## The plan (7 days)

Copy each **Issue** below into Linear under the Epic. Suggested labels in brackets.

### Epic: Public launch — JobScraper v1 (France-first)

---

### Day 1 — Green build & environment truth
- **[infra] Verify all prod env vars across the 3 DigitalOcean components + Vercel.** Confirm `JOBSCRAPER_API_*` (environment=production, auth clerk, JWKS/issuer, STATE_DATABASE_URL, AI_URL, SCRAPER_URL, CORS_ORIGINS), Stripe keys, storage, job-API keys. Confirm Vercel `NEXT_PUBLIC_API_URL` → `https://api.jobscraper.app`, Clerk prod keys, Stripe publishable, Sentry DSN. _AC: no service starts with a missing/placeholder secret._
- **[ci] Run the full check suite and fix anything red:** `npm --workspace apps/web run typecheck`, `lint`, `node scripts/check-frontend-metadata.mjs`, `node scripts/check-auth-integration.mjs`, `check-python-syntax.py`, `check-python-tests.py`. _AC: all green._
- **[db] Run `docs/deployment/supabase-mvp-setup.sql` in Supabase prod SQL editor.** Confirm pooled URL, URL-encoded password, `prepare_threshold=None`. _AC: tables exist, API connects._

### Day 2 — Billing works end-to-end
- **[billing] Create live Stripe Products/Prices** for growth (Pro monthly) + new **annual** price + scale. Set `JOBSCRAPER_API_STRIPE_*_PRICE_ID` (must start with `price_`, not `prod_`). _AC: `stripe_billing_ready()` returns true._
- **[billing] Test Checkout + webhook + customer portal live** (test card): free→Pro upgrade flips tenant plan, unlocks Application Tracker + monitoring, removes ads. Configure the live webhook endpoint + signing secret. _AC: `checkout.session.completed` and `customer.subscription.*` sync tenant billing._
- **[pricing] Add the annual toggle + founding promo code** on `/pricing`. _AC: FR + EN copy present, promo applies at Checkout._

### Day 3 — Scraping sources verified live
- **[scraper] Run `scripts/verify-job-sources.py`** against live public feeds; fix any broken source (real job-detail URLs must resolve). Confirm missing-credential sources are **skipped**, not shown. _AC: France Travail, Adzuna, Reed, Jooble, Remotive, Remote OK, Jobicy + configured ATS feeds all pass or are cleanly skipped._
- **[scraper] France Travail quota + Redis fallback check** under load. _AC: no crash when Redis is offline; local fallback engages._
- **[qa] Full flow smoke test as a real user:** signup → accept terms → upload CV → save FR preferences (roles + Paris/Lyon, CDI/alternance/stage) → Start Scraper → listings appear with CV fit %. _AC: jobs returned, dedup + filtering correct._

### Day 4 — Trust, legal & GDPR (France-first is a legal bar, not optional)
- **[legal] Finalize FR + EN:** Terms, Privacy, data-processing consent, cookie/consent banner (AdSense = consent required in EU), refund policy. _AC: legal pages render in both locales, consent gate before ads load._
- **[security] Confirm Sentry PII scrubbing** redacts emails, auth headers, cookies, API keys, CV/resume text, provider creds. Confirm the 4 Sentry projects receive events. _AC: a test error shows scrubbed payload._
- **[security] Tenant-isolation + Pro-gating audit** on every backend route (Application Tracker, monitoring, sources:write enforced server-side, not just hidden in UI). _AC: a free-tenant token gets 402/403 on Pro routes._

### Day 5 — Conversion surface & polish
- **[web] Landing + pricing + demo polish**, responsive, FR/EN complete, no `alert()` (use app modals/feedback). _AC: metadata check passes, Lighthouse mobile ≥ 90._
- **[web] Analytics + funnel:** confirm `NEXT_PUBLIC_GOOGLE_ANALYTICS_ID`, add signup/upgrade events. _AC: events fire in GA._
- **[email] Verify transactional emails** (welcome, upgrade confirmation, ad-free/monitoring active). _AC: emails deliver, correct FR/EN._

### Day 6 — Staging rehearsal & load
- **[qa] End-to-end rehearsal on production URLs** with 3–5 real testers (FR + EN). Log bugs as sub-issues. _AC: no P0/P1 open._
- **[perf] Light load test** on `/v1/job-search/start` and listings; watch DigitalOcean logs + Sentry. _AC: no 5xx spikes, France Travail quota respected._
- **[ops] Discord webhook alerts** confirmed for errors/support tickets. _AC: test alert received._

### Day 7 — Go live
- **[launch] Point production domain**, final env sweep, enable signups. _AC: public can sign up + subscribe._
- **[launch] Announce (France-first):** LinkedIn, relevant FR job/alternance communities, Product Hunt optional. _AC: launch post live, tracking link in place._
- **[ops] Monitor 24–48h:** Sentry (all 4 projects), Stripe events, scrape success rate. _AC: dashboards clean, first signups converting._

---

## Done: Railway → DigitalOcean migration

Completed before launch rather than after, so this is history, not a plan.

- All three services (api, ai, scraper) run on DigitalOcean App Platform, London region,
  with `deploy_on_push: true` from `main` — **merging to `main` is a deploy.**
- API is public at `api.jobscraper.app`; ai and scraper are internal.
- Spec lives in `.do/app.yaml`; `scripts/render-do-app-spec.py` merges real env values at
  deploy time. Supabase, Clerk, Stripe and Sentry were left where they were.
- Legal pages, the consent gate and the subprocessor list were updated to name
  DigitalOcean. `RAILWAY_GIT_COMMIT_SHA` survives as a dead Sentry-release fallback in
  three `observability.py` files — harmless, tracked in `docs/BACKLOG.md`.

**Open infrastructure item:** `jobscraper.app` is unreachable from some networks while
Vercel serves it correctly — see `docs/BACKLOG.md` §3.2 for the evidence. Deliberately
deferred until launch prep.

_Live defect register: `docs/BACKLOG.md`. Redesign phases and FTUE plan: `docs/design/`._
