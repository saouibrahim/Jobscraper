# Product walkthrough — every screen, every control, both tiers

Written 2026-08-05, before the walkthrough starts. Supersedes the ad-hoc testing done on
2026-08-04/05, which found real bugs but wandered: it covered the listings page in depth and
never opened Settings, billing, signup or the tracker's own buttons at all.

## Why this exists

The previous passes were driven by whatever the last click suggested. That is how the Pro
fetch-ceiling bug was found, but it is also why, after two sessions, nobody could answer "has
the whole product been tested?" — the honest answer was no, and it took an explicit question
from the user to surface that.

This plan fixes the method, not the coverage: a fixed inventory, a fixed order, and a written
result for every item. An item is not "tested" because it rendered. It is tested when it has
been operated and its effect confirmed.

## Scope — the real inventory

Twenty-six routes exist. Eight `/workspace/*` pages are duplicated at the bare path (`/listings`,
`/profile`, `/settings`, `/resumes`, `/applications`, `/job-preferences`) — the bare ones
re-export the same component, so they are one screen each, but **both URLs must be opened
once**: a signed-out visit to `/listings` versus `/workspace/listings` is a different redirect path.

### Marketing / unauthenticated
`/`, `/about`, `/pricing`, `/contact`, `/login`, `/signup`,
`/legal-notice`, `/privacy`, `/terms`, `/cookies`, `/refund-policy`

### Workspace
`/workspace` (dashboard), `/workspace/welcome` (FTUE), `/workspace/listings`, `/workspace/job-preferences`,
`/workspace/resumes` (CV Studio), `/workspace/applications` (tracker), `/workspace/profile`, `/workspace/settings`,
`/workspace/admin` (platform admin — currently unreachable, see Blocked)

### Settings is five panels, not one screen
`AppearanceSettings`, `GuidanceSettings`, `PrivacySettings`, `AccountSettingsPanel`,
`BillingSettingsPanel`. Each gets its own row in the results table.

### A pending rename that will move every workspace URL

`worktree-workspace-route-rename` (`fac7993`) moves `/app/*` to `/workspace/*`. It is **not in
`main` and not deployed**, so this walkthrough runs against `/app`. Two things matter if it lands
mid-walkthrough: `next.config.mjs` keeps `/app/:path*` redirecting to `/workspace`, so old URLs
still resolve, but the six `NEXT_PUBLIC_CLERK_*_REDIRECT_URL` vars in Vercel still point at
`/app` and would send sign-in to the legacy redirect until changed by hand. Re-check which prefix
is live before Pass 3.

### Cross-cutting, applied to every screen
Light + dark theme · English + French · 1440px + 390px width · signed-out redirect behaviour

## Method

**Evidence standard.** Every claim is backed by a screenshot or a database/API read, not by a
DOM snapshot alone. This matters: an accessibility snapshot once showed stale content and cost
half an hour of chasing a phantom account switch. Screenshots are ground truth.

**Verify before reporting.** Three findings across previous sessions were wrong and the user
correctly pushed back. Before logging a bug, confirm it in the code. Report second.

**Numbers must reconcile.** Wherever a screen shows a count, check it against another source —
the database, or another number on the same page. "48 found / 10 shown", "8 added / showing 3 of
3" and "CV fit with no CV" were all found this way, and all three were user-visible lies rather
than crashes.

**Fix policy.** Cosmetic and one-line fixes are made immediately and noted. Anything touching
behaviour, or larger than a few lines, is logged and batched — the walkthrough should not turn
into a refactor halfway through.

**Definition of done per control.** Operated → effect observed → effect confirmed to persist
(reload the page, or read the database). A button that shows a toast but writes nothing is a
failure, and that is exactly the shape of the apply-dialog bug.

## Order of passes

Ordered so that each pass sets up the next, and so the account-destroying operations come last.

| # | Pass | Account | Why here |
| --- | --- | --- | --- |
| 1 | Unauthenticated marketing + legal | none | No state; also confirms signed-out redirects |
| 2 | Signup + FTUE | **new throwaway** | Only chance to see first-run state; must precede anything that populates a tenant |
| 3 | Free tier, full workspace | `roothexer@gmail.com` | Re-verify the ten fixes from `9edc746`/`8a24ae7` still hold, then cover what was never opened |
| 4 | Pro tier, full workspace | `ibrsaou@gmail.com` | The paid surfaces; tracker buttons, billing, settings |
| 5 | Cross-cutting | Pro | Theme, locale, responsive, on screens already known-good |
| 6 | Destructive | Pro | CV delete, application delete, plan downgrade — last, because they remove the fixtures earlier passes rely on |

## Per-screen checklists

Each line is one result row: **pass / fail / blocked**, with evidence.

### Pass 1 — Marketing and legal
- `/` hero, every nav link, both CTAs, footer links, cookie settings button
- `/pricing` — plan cards, prices, **the `{price}` placeholder bug's home**, CTA per tier
- `/about`, `/contact` (submit the form; confirm it actually creates a support ticket via
  `/api/support-tickets`, do not trust the toast)
- Five legal pages render and are reachable from the footer
- `/login` and `/signup` render; **the "Development mode" Clerk badge is expected** and is a
  known launch blocker, not a new finding
- Signed-out visits to `/workspace`, `/workspace/listings`, `/listings` all redirect sensibly

### Pass 2 — Signup and first run
- Create the account; note every validation message on bad input
- Legal-acceptance gate (`legal-acceptance-gate.tsx`)
- `/workspace/welcome` three-step wizard (`setup-wizard.tsx`) — forward, back, skip, and what
  happens on reload mid-wizard
- Product tour (`product-tour.tsx`) — start, advance, dismiss, and whether it can be reopened
  from Settings → Guidance
- The dashboard checklist for a brand-new tenant: does it reach 100% and retire?

### Pass 3 — Free tier
- **Dashboard**: four stat tiles, setup checklist, "Jobs worth opening first", "Where your
  applications stand". Confirm the `8a24ae7` fixes: no unreachable "Applications connected"
  row, "Strong CV fits" no longer permanently zero
- **Preferences**: every field and every checkbox group — titles, the location multi-select
  (`location-multi-select.tsx`: search, add country, add city, remove, clear), 11 work types,
  skills, remote, seniority, 25 industries, salary + currency, excluded keywords, visa,
  8 profile fields, 38 languages. Save, reload, confirm persistence
- **CV Studio**: upload (**blocked — see below**), analyze, score display, set default,
  delete, the 3-CV cap, the 8 MB cap, and a rejected file type
- **Listings**: free cap of 10, "Show the other N" upgrade prompt, sort, tabs, save,
  open, details dialog, empty states
- **Application Tracker**: expect a Pro gate — confirm the 403 is presented as an upsell and
  not as an error banner (this is what `77f9415` fixed)
- **Settings**: all five panels
- **Profile**: fields and the "Edit job preferences" link
- Rewarded-ads scrape button (`rewarded-scrape-button.tsx`) — currently flag-disabled, so
  confirm it degrades cleanly rather than half-appearing

### Pass 4 — Pro tier
Everything in Pass 3 that differs, plus:
- **Listings**: 200 cap, pagination across all pages incl. last-page boundary, the draining
  inbox for both save *and* apply, Saved/Applied/Interview tabs, and the apply dialog fixed in
  `808401b`
- **Tracker**: the buttons never yet pressed — advance stage, move back, delete (with its
  confirm), stage filters, "next step" column
- **Billing**: current plan, renewal date, manage/cancel, and the **downgrade end-date bug**
  recorded in `billing-and-settings-plans.md` — confirm whether it still shows the wrong date
- **Admin** (`/workspace/admin`): expect 403/redirect, since no one can currently be an admin

### Pass 5 — Cross-cutting
- Dark mode on every workspace screen — the header opacity fix (`b00c94e`) especially
- French locale end to end; watch for untranslated keys and for text overflowing controls
- 390px width: the sidebar sheet, the listings table's horizontal scroll, dialog sizing
- The known fluid-typography gap is expected; record where it hurts most rather than re-finding it

### Pass 6 — Destructive
CV delete, application delete, cancel/downgrade. Last, deliberately.

## Blocked — needs the user

1. **CV upload.** Playwright cannot drive `#cv-file` in Firefox; clicking it never yields an
   interceptable chooser. Until a CV exists on the Pro tenant, CV analysis, the CV score, "Strong
   CV fits", and CV-based ranking are all untestable, and the "Match" column cannot be seen in
   its real "CV fit" state. **Ask the user to upload `A:\impDocs\cv_ibrahim_saou_25_26.pdf` by
   hand.**
2. **Stripe checkout.** Do not put through a real payment. Billing is inspected read-only unless
   the user provides a test mode path.
3. **A throwaway signup email** for Pass 2, or permission to use a `+tag` alias — Clerk sends a
   verification code that only the user can read.

## Exit criteria

Every row in the inventory has a result. Every failure is either fixed and re-verified, or
written to `docs/BACKLOG.md` with its cause. The summary states plainly what was **not** covered
— which is the thing the previous passes never did.

Related: `docs/plans/phase-5-scraping-engine.md`, `docs/plans/billing-and-settings.md`.
