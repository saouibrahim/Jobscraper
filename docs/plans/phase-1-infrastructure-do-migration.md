> Recovered 2026-08-03 from session transcript `a412a591-1c21-4df4-b2f4-ad76be15d0c8`.
> Claude Code plan-mode plans are never written to disk — they live only in the
> session that produced them. This one was nearly lost, and the phase map in
> `docs/BACKLOG.md` had already been rebuilt incorrectly from commit messages
> because of it. Archived verbatim; not edited to match what shipped.

# Phase 1: Infrastructure & MCP Setup — Railway → DigitalOcean + MCP Audit

## Context

JobScraper is a pre-launch, multi-tenant job-search SaaS with **four services**: web (Next.js), api (:8000), scraper (:8010), ai (:8020). All four currently have Railway configs/envs (see `railway_envs.txt` sections), with Vercel as the web target. **Disposition: web stays on/consolidates to Vercel (its Railway service is retired, not migrated); the 3 Python backend services migrate to DigitalOcean App Platform** (user decision). Redis moves to **DO Managed Valkey** (scraper hard-requires Redis in prod: `FRANCE_TRAVAIL_REQUIRE_REDIS=true`). Supabase (pooled Postgres + S3 Storage, no SDK — plain `postgresql+psycopg://`), Clerk, Stripe, Sentry, Resend all stay as-is. This phase also registers/audits the MCP servers needed by later phases. Pre-launch = direct migration, no zero-downtime choreography; Railway stays up as rollback until final verification. Budget: $200 DO student credit; projected spend ~$40–50/mo.

Fact check from exploration: root `.env` is **gitignored, never committed** — no history scrub needed, but the `OPENAI_API_KEY` in it gets rotated as a precaution. Web stays on Vercel; DB/storage stay on Supabase. "Highsfield" = **Higgsfield** — hosted remote MCP already exists at `https://mcp.higgsfield.ai/mcp` (registration only, nothing to build). **Impeccable** is a Claude Code plugin (already installed), not an MCP — that roadmap item is resolved by documentation, not construction.

---

## Stage 0 — Preflight & hygiene (no infra changes)

1. **Secure `railway_envs.txt`**: it holds all 4 services' production envs (sections: api L1, ai L51, scraper L69, web L92) and is currently untracked but NOT gitignored — add it to `.gitignore` immediately so it can never be committed.
2. Rotate the OpenAI API key from local `.env`; update local file + current Railway AI service env.
3. Env inventory = `railway_envs.txt` (already exists, commented per service) — source of truth for Stage 3; cross-check against `.env.example` (~130 vars) for anything missing.
4. Record current URLs: Railway service URLs, Vercel `NEXT_PUBLIC_API_URL`, Stripe webhook endpoint ID, Clerk origins, Sentry DSNs.
5. Confirm CI green on `main`; verify all 3 backend Dockerfiles build locally **from repo root** (`docker build -f services/api/Dockerfile .` etc.) — exactly what DO will do.
6. Confirm web's Vercel project is the live deployment (not the Railway `jobscraper-web` service); reconcile the web section of `railway_envs.txt` (L92–104) against Vercel's env config — anything set on Railway-web but missing on Vercel gets added to Vercel.

**Verify**: env inventory saved; 3 local builds pass; rotated key works.

## Stage 1 — DO account, project, Managed Valkey

1. Confirm $200 credit; create DO project `jobscraper-prod`; generate DO API token (store locally, never in repo).
2. **Region**: co-locate with the Supabase project region (check via Supabase MCP `get_project`); French-market product → expect EU → **FRA or AMS**. Valkey in same region/VPC.
3. Provision Managed Valkey (smallest, 1 GB, ~$15/mo); note the `rediss://` (TLS) connection string; restrict trusted sources to the app once created.

**Verify**: project + Valkey `online` via doctl/DO MCP.

## Stage 2 — App spec (`.do/app.yaml`, new file)

1. One DO app, three components; each: GitHub source (this repo), `source_dir: /`, `dockerfile_path: services/<svc>/Dockerfile`, `deploy_on_push: true` on `main`.
2. Topology: **api = public service** (http_port 8000; needed by Vercel web + Stripe webhook). **ai + scraper = internal services** (intra-app DNS `http://ai:8020`, `http://scraper:8010`) — removes public-URL hop; fallback to public routes if internal networking misbehaves.
3. **Playwright**: scraper build arg `INSTALL_PLAYWRIGHT_BROWSERS=true` (dynamic fetch quality is a product feature); size scraper 1–2 GB. One-line flip to `false` if credit burn matters more.
4. Health checks: `/healthz` per component (mirrors railway.json); generous `initial_delay_seconds` for scraper.
5. Secrets as `type: SECRET` placeholders (values in DO console only); `${PORT}` already honored by all services — no change.

**Verify**: `doctl apps spec validate .do/app.yaml`.

## Stage 3 — Env-var migration (mapping strategy, not a 130-var dump)

Process `railway_envs.txt` section by section; reconciliation rule: every var ends up **mapped / marked obsolete / flagged unknown — zero unclassified** before deploy. The web section (L92–104) maps to Vercel (Stage 0.6), not DO.

- **api** (`JOBSCRAPER_API_*`, pydantic-settings): copy verbatim, except topology vars → `JOBSCRAPER_API_AI_URL=http://ai:8020`, `JOBSCRAPER_API_SCRAPER_URL=http://scraper:8010`; CORS unchanged (Vercel domains don't move — verify only).
- **ai** (unprefixed): rotated `OPENAI_API_KEY`, `AI_PROVIDER`, `SENTRY_*` — small set.
- **scraper** (ad-hoc `os.getenv`): provider creds (`FRANCE_TRAVAIL_*`, `USAJOBS_*`, `ADZUNA_*`, `REED_API_KEY`, `JOOBLE_API_KEY`) + `SENTRY_*` unchanged; **`REDIS_URL` → Valkey `rediss://`**; keep `FRANCE_TRAVAIL_REQUIRE_REDIS=true`.
- **All three**: `SENTRY_RELEASE` per code delta #1 (DO doesn't inject `RAILWAY_GIT_COMMIT_SHA` — without action, Sentry releases silently go empty).

**Verify**: DO resolved env diffed against inventory; api's pydantic-settings hard-fails on missing vars at boot — that's the test.

## Stage 4 — First deploy + smoke test (Railway still live)

1. Merge spec + code-delta branch; create DO app; watch 3 builds.
2. Add app as Valkey trusted source.
3. Smoke against **DO api URL** (Vercel untouched): `/healthz`; `scripts/verify-job-sources.py` pointed at DO api (the launch doc already designates this as the migration smoke test); one Clerk-authed request; api→ai and api→scraper round trips; France Travail Redis-over-TLS coordination; deliberate error → Sentry event with correct environment + non-empty release.

**Verify**: all smoke checks pass while Railway untouched (rollback = do nothing).

## Stage 5 — Cutover & Railway retirement

1. Vercel: `NEXT_PUBLIC_API_URL` → DO api. **Decision**: custom domain `api.<domain>` now (avoids a second Stripe/Clerk/CORS touch later) vs `*.ondigitalocean.app` temporarily.
2. Confirm `JOBSCRAPER_API_CORS_ORIGINS` covers Vercel prod + preview domains.
3. Stripe: register webhook at new domain (`/v1/billing/stripe/webhook`), new signing secret into env, dashboard test event; old endpoint **disabled-not-deleted** for a week.
4. Clerk origins: verify (web domain unchanged — likely no-op).
5. Full e2e on prod web: sign-up → search → Stripe test checkout → webhook → Resend email.
6. Merge hosting-disclosure delta ("Vercel and DigitalOcean").
7. **Gate**: 24–48 h clean Sentry/DO logs → delete **all four** Railway services (api, ai, scraper, AND the redundant `jobscraper-web` — web serves from Vercel only) + Railway Redis + Git integration. (After this step there is no rollback target — hence the soak window.)

## Stage 6 — MCP setup & audit

Config policy: project `.mcp.json` (doesn't exist yet) for shared servers, secrets via env expansion (`${DIGITALOCEAN_API_TOKEN}`) or OAuth — **never literal tokens committed**.

1. **DigitalOcean**: official MCP (digitalocean-labs — verify exact package at execution, expected `npx @digitalocean/mcp`); DO token via shell env var; after migration, re-scope token to App Platform + databases.
2. **Stripe**: remote `claude mcp add --transport http stripe https://mcp.stripe.com` (OAuth); fallback `npx @stripe/mcp` with restricted key.
3. **Higgsfield**: `claude mcp add --transport http higgsfield https://mcp.higgsfield.ai/mcp` — registration only; used in design phases.
4. **Impeccable**: no action — plugin already installed; mark roadmap item resolved.
5. **Audit pass**: `/mcp` shows all connected — Vercel, Supabase, Sentry, Figma, Linear, Clerk (existing) + DO, Stripe, Higgsfield (new). One read-only call each (DO: list apps; Stripe: list products; Higgsfield: tools/list). Record results table.

---

## Code deltas (complete set of code changes this migration forces — items only)

1. **Sentry release fallback** — replace/extend `RAILWAY_GIT_COMMIT_SHA` fallback:
   - `services/api/app/observability.py:43`
   - `services/ai/app/observability.py:44`
   - `services/scraper/app/jobscraper_scraper/observability.py:45`
2. **Hosting disclosure** — `NEXT_PUBLIC_HOSTING_PROVIDER` → "Vercel and DigitalOcean"; check fallback text in `apps/web/lib/legal-content.ts` + `apps/web/messages/extended/{en,fr}.json` (surfaces on /terms /privacy /legal-notice /cookies /refund-policy).
3. **New** `.do/app.yaml` (Stage 2) and `.mcp.json` (Stage 6).
4. **Redis TLS check** — `services/scraper/app/jobscraper_scraper/provider_coordination.py` must accept `rediss://`; patch only if needed.
5. **Cleanup (post-retirement)** — optionally delete `services/*/railway.json`; update `docs/launch/one-week-launch-plan.md` epic status; `.env.example` Railway comments.
6. **No CI changes** — DO deploys from GitHub directly; `ci.yml` stays the pre-merge gate.

## Success criteria

1. Three services build/run on one DO App Platform app from GitHub; `/healthz` green everywhere.
2. Scraper coordinates via Valkey over TLS; `FRANCE_TRAVAIL_REQUIRE_REDIS=true` satisfied.
3. ai + scraper internal-only; api public (custom domain preferred).
4. Prod web (Vercel) → DO api; full e2e passes; `verify-job-sources.py` passes against DO.
5. Sentry events from all 3 DO services with correct environment + non-empty release.
6. Railway project fully deleted (all 4 services incl. web); web serves exclusively from Vercel with reconciled envs; legal pages say "Vercel and DigitalOcean"; OpenAI key rotated; `railway_envs.txt` gitignored.
7. Nine MCP servers connected + audited; no secrets in repo; spend ≤ ~$50/mo within credit.
