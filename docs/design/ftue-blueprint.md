# FTUE Blueprint

Execution contract for **Phase 3 — First-Time User Experience**: everything between
"account created" and "first ranked listings on screen".

Phase 3 was deferred twice, so it is being built last against a finished workspace. That
ordering is an advantage, not an apology: every primitive the FTUE needs already exists and
is proven in production use, so this phase composes rather than invents.

Read alongside `apps/web/DESIGN.md` (system of record), `docs/design/workspace-redesign-blueprint.md`
(Phase 4, whose §5 item 7 defers the onboarding routes to here), and `docs/BACKLOG.md`.

---

## 1. What happens today

A new signup lands on `/workspace` — the dashboard — with no CV, no preferences, and no listings.

The layout chain in `app/workspace/layout.tsx` is:

```
AppAuthGate → LegalAcceptanceGate → ProductTour → children
```

So the *only* thing standing between signup and an empty dashboard is the legal gate. After
accepting terms the user is dropped into a workspace whose every panel is an empty state,
with a product tour pointing at features that have no data to show. Nothing tells them that
preferences are the thing that makes the product work.

Both onboarding routes are dead:

- `app/onboarding/page.tsx` renders `<JobPreferencesForm />` inside `AppFrame` — but
  `next.config.mjs` redirects `/onboarding` → `/workspace/job-preferences`, so it never renders.
  It is a verbatim duplicate of the page it redirects to.
- `app/onboarding-guide/page.tsx` calls `redirect("/workspace")` on its first line.

**There is no completion flag anywhere.** No `setup_completed`, `onboarding_completed`, or
equivalent exists in the API models or the web types. This is the single most important
finding for this phase, because a wizard you cannot mark as finished will either re-run
forever or never run at all.

What *does* exist and should be reused:

| Piece | Location | Note |
| --- | --- | --- |
| `PUT /v1/profile/setup` | `services/api/app/api/v1/router.py:318` | Writes profile **and** preferences in one call, records a `preferences_saved` event. Already the exact shape a wizard needs. |
| `JobPreferencesForm` | `components/job-preferences-form.tsx` | Migrated in Phase 4. Reads via `FormData`; `target_titles`, `skills`, and two selects are `required`. |
| `uploadAndAnalyzeResume` | `lib/client-api.ts:452` | CV upload + analysis in one call. |
| `startJobSearch` | `lib/client-api.ts:327` | Kicks the first run. |
| `ProductTour` | `components/product-tour.tsx` | Per-profile completion in `localStorage`; degrades to a centered overlay when a `data-tour` target is missing. |

---

## 2. Completion signal

**Decision: derive it, do not migrate for it.**

A user has completed setup when their preferences carry at least one entry in
`target_titles`. That is already the form's first required field, it is already persisted by
`PUT /v1/profile/setup`, and it is already fetched on every workspace load by
`workspace-session.tsx`. No schema change, no backend deploy, no migration.

The honest cost: a user who deletes every target title gets sent back through the wizard.
That is a rare action whose most likely cause is confusion, so re-running setup is arguably
the correct response rather than a bug. If that judgement proves wrong in the field, add a
persisted flag then — the derive-first approach does not block it.

Do **not** use `localStorage` for this. The product tour can, because re-showing a tour is
harmless; re-running setup on a second device would be insulting.

---

## 3. Routing

Add the setup step as a fourth gate in the existing chain:

```
AppAuthGate → LegalAcceptanceGate → SetupGate → ProductTour → children
```

`SetupGate` does not render the wizard inline. It reads the session, and if setup is
incomplete and the current path is not already the wizard, it redirects to `/workspace/welcome`.
Rendering a multi-step flow as an invisible gate would break the back button and give every
step the same URL.

`/workspace/welcome` lives under `app/workspace/` so it inherits auth and legal for free, but it renders
**full-bleed** — no `AppSidebar`, no `AppTopbar`, no `AppFrame`. A first-run user has nothing
to navigate to; showing them a nav rail of empty pages is noise that competes with the one
thing you want them to do. On completion it redirects to `/workspace/listings`, not `/workspace` (see §4).

The two dead routes are resolved as follows: **delete both.** `/onboarding` is a duplicate
page behind a redirect, and `/onboarding-guide` is a one-line redirect to a route that
already exists. Neither carries anything `/workspace/welcome` needs. Remove the `/onboarding`
redirect from `next.config.mjs` at the same time so the path 404s honestly instead of
silently landing somewhere unrelated.

---

## 4. The flow

Four steps, with a persistent progress indicator built on the `Progress` primitive.

**Step 1 — Terms.** Fold the existing legal acceptance into the wizard as its first step
rather than keeping it a separate full-screen modal that fires before the wizard starts.
Two modals back to back on a brand-new account reads as bureaucracy. `LegalAcceptanceGate`
stays mounted for *returning* users whose acceptance has lapsed (a terms revision), so both
paths keep working; the wizard simply renders the same acceptance controls as step 1 when
acceptance is not current.

This step is also where the gate's accessibility defect gets fixed — see §5.

**Step 2 — CV.** Upload via `uploadAndAnalyzeResume`. **Skippable**, and say so plainly. A
CV is what powers match scoring, but blocking a first run on a file the user may not have to
hand is how you lose them at step two. If skipped, listings show without match percentages
and a quiet inline prompt offers to add a CV later.

**Step 3 — Preferences.** The narrow path only: target titles, locations, skills, contract
type. `JobPreferencesForm` in its full form is long — correct for the settings page, wrong
for a first run. Extract the four fields into the wizard rather than reusing the whole form,
and leave the full form untouched at `/workspace/job-preferences` for editing later. Submit with
`PUT /v1/profile/setup`, which is already built for exactly this.

France-first defaults apply: locations pre-filled with nothing, but contract type offering
CDI / CDD / alternance / stage as first-class options, not buried behind "other".

**Step 4 — First scrape.** Call `startJobSearch` and show live progress. This is the payoff
step and it must not look like a spinner: name the sources as they are checked, since that
is both honest and reassuring. Redirect to `/workspace/listings` on completion — the user should
land on results, not on a dashboard summarising results they have not seen.

Then hand off to `ProductTour`, which now has real data to point at.

### Failure paths, which are not optional

- **Zero listings.** The most likely bad first run. Do not show an empty table. Say what was
  checked and offer to widen filters, reusing the honest-count work tracked in
  `docs/BACKLOG.md` §1.1 if it has landed by then.
- **Scrape fails outright.** Offer retry; never strand the user mid-wizard with no exit.
- **Refresh mid-wizard.** Each step must be re-enterable. Deriving completion from server
  state (§2) gives this mostly for free, but step position needs to survive a reload too.

---

## 5. Fix while here

`components/legal-acceptance-gate.tsx` is pre-Phase-2 markup and the **first screen a new
account ever sees**: hand-rolled `rounded-lg border border-border bg-card` panels, raw
`<button className="h-11 rounded-lg bg-primary …">`, bare `<input type="checkbox">`.

More seriously, it declares `role="dialog" aria-modal="true"` on a plain `<div>` with no
focus trap and no scroll lock — the same defect class fixed in four Phase 4 dialogs. Focus
could tab straight out of it into the workspace behind. Rebuild it on `Dialog`, `Checkbox`,
and `Button`. This is a live accessibility defect, not a restyle, which is why it is also
logged in `docs/BACKLOG.md`.

Note that this gate must **not** close on Escape. It is non-dismissible by design — there is
nothing behind it to return to, and the only legitimate exits are accepting or signing out.
`DialogContent` therefore grew a `hideClose` prop, and the gate blocks Escape and
outside-clicks explicitly. An affordance that cannot work is worse than none.

---

## 6. Standing rules

Unchanged from Phase 4, restated because a wizard is where they get broken:

- **No-Kicker Rule.** "Step 2 of 4" is *not* an eyebrow above the heading — it belongs in the
  progress indicator, which is a real control, not decoration.
- **FR/EN parity** on every string, every error, every skip link. France-first means the
  French copy is not a translation afterthought.
- **Nothing-Enters-From-Nowhere.** Step transitions start at 0.92 opacity, travel ≤18px.
- **`LazyMotion` is `strict`** — `m.*` only, never `motion.*`.
- Don't re-declare a card, input, or button inline. If a primitive does not fit, fix the
  primitive.

---

## 7. Done when

1. A brand-new account is routed into `/workspace/welcome` and cannot reach an empty dashboard by
   accident.
2. The flow completes end to end in **both** locales and lands on populated listings.
3. Skipping the CV step produces a working run without match scores.
4. A returning user with completed setup never sees the wizard again, on any device.
5. A lapsed-terms user still gets the acceptance gate.
6. ~~The legal gate traps focus and locks scroll, and cannot be escaped except by accepting
   or signing out.~~ **Done** — rebuilt on the primitives.
7. ~~`/onboarding` and `/onboarding-guide` no longer exist, and neither does the redirect.~~
   **Done.**

## 8. Built so far

- **Step 1 — legal gate** rebuilt on the primitives (`4023f9b`).
- **Step 2 — `SetupGate`** routes incomplete accounts to `/workspace/welcome`; completion derived
  from `preferences.target_titles` (`051c705`).
- **Step 3 — the wizard**: three steps (essentials → CV → first search) with a progress
  indicator, both locales at full parity.
- **Step 8 — dead onboarding routes deleted.**

**Still open:** the terms step was *not* folded into the wizard. The compliance review found
that `LegalGate.processingTwo` is an acknowledgement of contractual necessity rather than
consent, so re-presenting it as wizard step 1 would need the copy reworked first — a legal
question, not a layout one. The gate stays where it is until that wording is settled.

Art. 9 consent for CV analysis is attached to the CV step, which is where the special
category processing actually happens and why that step stays skippable. **The wording is
plain-language and needs a lawyer's sign-off** — see `docs/legal/compliance-review.md`.
