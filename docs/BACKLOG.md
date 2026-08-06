# JobScraper — Backlog

The living register of known defects, dead code, and deferred work. Before this file
existed, all of it lived in chat transcripts and agent memory, which meant a fact was only
as durable as the session that discovered it.

**Conventions.** Every entry states what is wrong, where, and how you would know it was
fixed. An entry leaves this file when the fix is merged to `main` — not when it is written.
Entries carry the commit that closed them so the history stays auditable.

Last reconciled against the tree: 2026-08-03, branch `redesign/phase-2` at `d16e20f`.

---

## 0. Phase map

| Phase | Scope | Stages | State |
| --- | --- | --- | --- |
| 1 | Infrastructure & MCP — Railway → DigitalOcean | 0–6 | Complete |
| 2 | Design system & UI overhaul (public surfaces) | 0–8 | Complete (`f7c1125`) |
| 3 | FTUE — setup gate, welcome wizard, first scrape | 1–8 | Complete, 7/8 (terms step deferred) |
| 4 | Workspace UI — sidebar, dashboard, listings, tracker, CV Studio, settings, admin | 1–7 | Complete |
| 5 | Scraping engine — HTML scraping, source health, honest counts | TBD | Next |
| Final | Compliance review, legal sign-off, price/Stripe agreement | — | Deferred here by decision |

Phases 1 and 2 were planned in plan mode and their stage detail is archived in
`docs/plans/`. Phases 3 and 4 were never plan-moded; their contracts are
`docs/design/ftue-blueprint.md` and `docs/design/workspace-redesign-blueprint.md`.

**How this table went wrong once.** Plan-mode plans are never written to disk — they live
only in the session that produced them. When that session ended, Phase 1 and every stage
number went with it, and this map was rebuilt from commit messages instead. The
reconstruction lost Phase 1 entirely and reported "there is no Phase 1" as fact. Recovered
2026-08-03 from the transcript. **Any future plan-mode plan gets written to `docs/plans/`
before work starts on it.**

---

## 1. Open defects

### ~~1.1 Zero-match scrapes report no pre-filter count~~ — CLOSED 2026-08-04
Fixed across Phase 5 Stage 1 (`1915c6c`, `06a944c`, `e141d18`, `d007c53`). The count was
not merely unreported — `_filter_jobs` returned only survivors, so it was destroyed at the
boundary. It now travels scraper → API → browser, and a completed run that saved nothing
distinguishes "the sources returned nothing" from "the filter discarded everything".

<details><summary>Original entry</summary>

### 1.1 Zero-match scrapes report no pre-filter count
**Half fixed.** The UI now distinguishes "no listings yet" from "your filters excluded
everything", and a completed run with nothing saved names the sites it checked rather than
claiming "0 added" (`0137f46`, `cf7d220`). What is still missing is the honest number: the
API does not report how many listings were fetched before the relevance filter ran, so the
user cannot tell a broken source from a narrow filter.

*Needs:* a pre-filter count on the run record, surfaced as "N fetched, 0 matched your
filters" with a link that widens them.
*Done when:* a run that fetches and discards shows both numbers.

</details>

### 1.1b Relevance is implemented twice, and the strict copy wins
**Partly fixed; the architecture is still wrong.**

`isRelevantToPreferences` in `apps/web/lib/api.ts` re-filters listings in the browser
after the scraper has already filtered them. Two independent implementations of "is this
listing relevant", and the user only ever sees the stricter of the two.

That produced the reported bug: a run said **"8 listings found" above an empty table**.
The scraper, with role families, correctly kept eight "Software Engineer" listings for a
`developer` search; the browser filter had no alias or family layer at all — not even the
translation aliases the scraper has had for months — so it discarded all eight. Nothing was
broken server-side, and every server-side fix left the symptom untouched.

The client filter now mirrors `ROLE_TOKEN_ALIASES` and `ROLE_FAMILIES`, which fixes the
symptom. **It does not fix the cause.** Two hand-synced copies of the same rules will
diverge again the moment either side changes.

**It diverged again, and the same bug came back — 2026-08-06.** A free tenant reported
listings that matched their saved filters not appearing. Two more places where the browser
copy was stricter than the scraper:

- **Location was compared at one level of detail only.** The saved location was reduced to
  its first comma part, so `"Paris, France"` became `"paris"` and every listing whose own
  location read `"Boulogne-Billancourt, France"` or `"Île-de-France, France"` was thrown
  away — Paris-area jobs, discarded from a Paris search. A country-only saved location was
  the mirror image: `"France"` discarded everything located `"Paris"`.
- **Titles required *every* target token.** The scraper accepts a two-thirds overlap; the
  browser demanded all of them, so a saved target of "Alternance Cybersécurité Réseau"
  discarded "Alternance Cybersécurité".

Measured on seven representative listings, the browser copy hid **six**, of which four were
genuine matches. Both defects fixed by matching the scraper's rules (any location level;
the same 0.66 threshold), verified before and after against the real `composeDashboardData`.

**A third defect remains open, and is the ordering.** `/v1/jobs` applies the plan cap
(10 for `starter`) *before* the browser filter runs, so anything the browser then hides
is subtracted from an already-capped list with no replacement drawn from the pool. A free
tenant can be shown seven listings while the pool holds two hundred. Harmless only while
the two filters agree — which is precisely what cannot be relied on.

*The real fix:* `/v1/jobs` filters by the caller's preferences server-side, and this
function is deleted. It exists because `/v1/jobs` returns every job for the tenant,
including ones from earlier searches under different preferences — so deleting it today
would flood the table with stale results. Move the filter, then remove it.

*Done when:* there is exactly one implementation of relevance in the codebase.

### 1.2 `getDashboardData()` is a stub, so SSR contributes nothing
`apps/web/lib/api.ts` always returns `mode: "loading"` with empty data. Every workspace
page server-renders an empty shell and then refetches everything on the client. The
skeletons added in Phase 4 hide this well enough that it no longer *looks* broken, which is
exactly why it needs writing down — the cost is now invisible.

*Done when:* first paint carries real data, or the stub is deliberately kept and this entry
is closed with the reasoning recorded.

---

## 2. Dead code

| Path | Why dead |
| --- | --- |
| `apps/web/components/ai-provider-settings.tsx` | Not imported anywhere. |
| `apps/web/components/deployment-readiness.tsx` | Not imported anywhere. |
| `apps/web/components/analytics-panel.tsx` | 80 lines, never routed. |
| `apps/web/app/{app/analytics,app/sources,analytics,sources}/` | Empty directories (untracked by git — local artifacts only). |

`app/onboarding/page.tsx` and `app/onboarding-guide/page.tsx` were deleted in Phase 3, along
with the `/onboarding` redirect. First-run setup lives at `/workspace/welcome`.

### Not dead — corrected 2026-08-03
An earlier revision of this file listed
`app/{listings,applications,resumes,settings,profile,job-preferences}/page.tsx` as dead on
the grounds that redirects shadow those routes. **That was wrong, and acting on it would
have broken the workspace.** Those six files are the actual page implementations;
`app/workspace/<name>/page.tsx` is a one-line `export { default } from "@/workspace/<name>/page"` for
each. The redirect makes the top-level *route* unreachable — it does not make the *file*
unused.

What is true is narrower: Next builds route entries for six paths no request can reach. That
is a small build-output wart, not dead code, and the fix is to invert the indirection —
move each implementation under `app/workspace/` and let the top-level path be only a redirect —
not to delete anything.

*Recorded rather than quietly edited, because a register that hides its own errors is worth
less than one that shows them.*

Phase 3 decides the fate of the two onboarding routes: revive them as the FTUE, or delete
them. Do not resolve that here.

*Done when:* each row is either deleted or has a written reason to stay.

---

## 3. Configuration and ops

### 3.1 `NEXT_PUBLIC_SUPPORT_EMAIL` is unset — fallback points at a domain we do not own
Seven call sites fall back to `support@jobscraper.ai`. The project owns `jobscraper.app`.
Every legal page (terms, privacy, cookies, refund, legal notice), the contact page, and the
footer currently publish an address that cannot receive mail. On a France-first product
where the legal pages are a compliance surface, this is worse than cosmetic.

*Done when:* the variable is set in the DigitalOcean panel and Vercel, and the fallback
string is changed to an owned address so a future unset cannot resurrect the bug.

### 3.2 `jobscraper.app` unreachable from some networks — **the site itself is fine**
Resolved 2026-08-03. Three earlier diagnoses were wrong (TLS, paused project, unassigned
production deployment) because the premise was wrong: **the site was never down.**

Evidence:

| Test | Result |
| --- | --- |
| `nslookup jobscraper.app` | `216.198.79.1` — Vercel's documented apex A record. DNS is correct. |
| `curl https://jobscraper.app` | TCP connect times out. Never reaches TLS. |
| Same IP, port **80** | Also times out — so not a certificate problem. |
| `curl --resolve www.jobscraper.app:443:216.198.79.195` | **HTTP 200**, valid cert, real HTML, `<title>JobScraper \| Automated Job Search and Application CRM</title>` |
| Same override on the apex | **HTTP 308** — the correct apex→www redirect. |

So Vercel serves the domain correctly with a valid certificate. The single failing link is
reachability of the anycast IPs `216.198.79.1` / `64.29.17.1` from this network, while
`216.198.79.195` in the same `/24` works from the same machine. That points at ISP or local
routing, not at the deployment.

*Verify from outside the network before touching anything:* load `jobscraper.app` on a phone
using mobile data, not Wi-Fi. If it loads, there is nothing to fix in Vercel and the entry
closes. If it fails there too, escalate to Vercel support with the table above — DNS
correct, edge reachable on one IP and not another, is their side.

**Lesson for the register:** `live: false` in the Vercel project payload did not mean the
site was down. Do not infer an outage from one field when a request would settle it.

### 3.3 `RAILWAY_GIT_COMMIT_SHA` fallback survives in three `observability.py` files
Harmless dead code post-migration — the variable is never set on DigitalOcean, so the
fallback silently yields nothing. Cleanup, not a bug.

---

## 4. Engine

### 4.1 HTML scraping is built but never runs
Scrapling never HTML-scrapes in production. Of 26 active catalog sources, 12 are pure APIs
and 14 are ATS JSON endpoints fetched with Scrapling used as an HTTP client. All 320
`generic_career_page` sources are inactive, so Chromium is installed at build time and
never launched.

A probe of 191 non-restricted candidates (98 sampled) found roughly: 46% require JS, 29%
disallowed by robots.txt, 13% directly scrapeable, 12% unreachable. The scrapeable tail
includes Welcome to the Jungle, XING, karriere.at, and Ausbildung.de.

LinkedIn, Indeed and Glassdoor are excluded on purpose — they are `restricted`
partner-application tracks, not oversights.

*Done when:* the verified-scrapeable sources are activated with selectors and a run
produces listings attributable to the HTML path.

### 4.2 Careerjet is wired but unverified against production
`CAREERJET_AFFID` and `CAREERJET_USER_IP` are set on the api component in DigitalOcean.
The adapter has never been confirmed returning listings from a live run.

*Done when:* a production run shows Careerjet-sourced listings.

---

## 5. Release gates

1. **Merge `redesign/phase-2` → `main`.** 20 commits, pushed at `d16e20f`; `main` sits at
   `614719e`. Blocked on reviewing the preview, which is blocked on §3.2. Merging
   auto-deploys all three DigitalOcean services (`deploy_on_push: true`) — so the merge is
   a deploy, not just a merge.
2. **Phase 3 FTUE.** No plan document exists yet; write one before building.

---

## Closed

Kept so a regression is recognisable as a regression.

- **Workspace polling storm** — `cf7d220`. The 1800 ms run poll awaited `onChanged()`,
  forcing a six-endpoint refetch past the 15 s cache every tick. Now syncs only when
  `jobs_found` moves, at most every 10 s, and always once on terminal status. ~2.8 req/s → ~1.15.
- **"Live workspace data could not be reached yet." banner on healthy first loads** —
  `0137f46`. Fired whenever `mode !== "api"`, which included `loading` and `partial`.
  Now `error` → danger alert with retry, `partial` → quiet warning, `loading` → skeleton.
- **Application tracker flicker** — `f32792c`. Two independent mount-time fetches resolved
  plan separately, so the page and the nav item each popped in. `workspace-session.tsx` now
  resolves profile + plan once per visit from a module-scope snapshot.
- **Workspace brand link threw signed-in users to the marketing page** — `b23d9b8`.
  The sidebar brand pointed at `/`; now `/workspace`.
- **New API adapters silently fetched nothing** — `e050d91`. `arbeitsagentur` and
  `careerjet` were missing from `PUBLIC_FEED_ADAPTERS`, so `_scraper_source_type()`
  returned `"custom"` and sent JSON endpoints down the HTML path — empty results, no error.
  A regression test now walks every active API adapter.
- **Railway named as a live subprocessor after the DigitalOcean migration** — `d16e20f`,
  **reopened and completed later the same day.** The original fix changed
  `lib/legal-content.ts` and I recorded the entry as closed. It was not: the same claim also
  lived in `messages/extended/{en,fr}.json:172` (`LegalGate.processingTwo`) — the sentence
  rendered *directly above the two consent checkboxes whose acceptance is recorded*. So the
  worse of the two instances survived, in both locales, and shipped to production. Found by
  the compliance review, not by me. Closing an entry on a grep that was narrower than the
  claim is how a register starts lying.
- **Legal acceptance gate was not a real dialog.** The first screen every new account sees
  declared `role="dialog" aria-modal="true"` on a plain `<div>` — no focus trap, no scroll
  lock, so focus tabbed straight out into the workspace behind it. Its two mandatory
  consents carried that obligation in a red asterisk and nothing a screen reader could
  reach. Rebuilt on `Dialog` + `Checkbox` + `Button`; `DialogContent` grew `hideClose` for
  dialogs that genuinely may not be dismissed.
