# Workspace Redesign Blueprint

Execution contract for Phase 4. Phase 2 established the design system on the public
surfaces (landing, auth, marketing) and deliberately did **not** touch the authenticated
workspace beyond the automatic token/font re-skin. This document says what Phase 4 builds.

Read alongside `apps/web/DESIGN.md` (the system of record) and `apps/web/PRODUCT.md`
(product truth, including the standing premium-SaaS visual commitment).

---

## 1. Shell and navigation

**Today.** `components/app-menu-bar.tsx` (260 lines) is a sticky topbar with a horizontally
scrolling nav (Dashboard, Preferences, CV Studio, Listings, Tracker, plus Admin). There is no
sidebar. `components/app-frame.tsx` renders a page header with an eyebrow, an `<h1>`, and
Profile/Settings text links — which are *also* icon buttons in the topbar, so both appear twice
on every page.

**Target.** A persistent left sidebar, per the standing brand commitment ("large side
navigation"), with the topbar reduced to page context and account controls.

- Sidebar: brand mark, primary nav, plan badge, account menu at the bottom. Collapsible to
  icons at `lg`, becoming a sheet below `md`.
- Topbar keeps only: page title, page-level actions, theme toggle, language switcher.
- Remove the duplicated Profile/Settings links from `AppFrame`; they belong in the sidebar
  account menu once.
- Keep every `data-tour` attribute — `components/product-tour.tsx` targets
  `dashboard`, `cv-studio`, `preferences`, `listings`, `application-tracker` by attribute, and
  silently degrades to a centered overlay when a target is missing.

**Fix while here.** `AppFrame` translates page titles by matching against a hardcoded `Set` of
English strings (`translatedPageValue`), passing unmatched titles through untranslated — which
is why `app/settings/page.tsx` ships the literal eyebrow "Account preferences". Replace with
i18n keys passed by each route. The set still contains "Sources" and "Scraping operations" for
views that no longer exist.

---

## 2. Per-view migration map

Primitives that exist today: `button`, `card` (+`Panel`), `input` (+`Textarea`, `Select`,
`fieldClass`), `label`, `badge`, `dialog`, `skeleton`.

| View | File (lines) | Replace with | New primitives needed |
|---|---|---|---|
| Dashboard | `components/analytics-insights.tsx` (317) | `Card` for MetricCard/NextActionCard/ChecklistCard/TopJobsCard/PipelineCard; `Badge` for deltas | `Progress`, `Tooltip` |
| Listings | `components/listings-table.tsx` (842) | `Card` for the mobile list rows, `Badge` for fit/stage pills, `Dialog` for the detail modal, `Select` for filters | `Table`, `DropdownMenu`, `Checkbox`, `Tooltip` |
| Applications | `components/application-kanban.tsx` (412) | `Card` per application, `Badge` for stage, `Button` for the icon actions | `DropdownMenu`, `Tooltip` |
| CV Studio | `components/resume-studio.tsx` (687) | `Card` for SavedCvPanel/Scorecard/Suggestions, `Skeleton` for AnalysisLoading, `Dialog` for ConfirmDeleteResume, `Badge` for Pills | `Progress`, `Tabs` |
| Preferences | `components/job-preferences-form.tsx` (731) | `Input`/`Select`/`Label` replacing the local `Input`/`SingleSelect`/`MultiChoice`; `Card` per `PreferenceSection` | `Checkbox`, `RadioGroup`, `Switch`, `Combobox` (for `location-multi-select.tsx`, 216) |
| Settings | `app/settings/page.tsx` + 6 panels | `Card` replacing the local `Card` and `SettingCard`; `Dialog` for DeleteAccountPanel | `Switch`, `Tabs`, `Separator` |
| Profile | `components/profile-client.tsx` (270) | `Card` replacing local `Panel`/`Row` | `Separator` |
| Admin | `components/admin-operations-dashboard.tsx` (146) | `Card`, `Badge` | `Table` |

**Radix packages to add** (pre-approved by this blueprint): `@radix-ui/react-dropdown-menu`,
`@radix-ui/react-checkbox`, `@radix-ui/react-radio-group`, `@radix-ui/react-switch`,
`@radix-ui/react-tabs`, `@radix-ui/react-tooltip`, `@radix-ui/react-progress`,
`@radix-ui/react-separator`. `Table` is a plain styled element, no Radix needed.

Every new primitive uses the `focus-visible:` ring idiom and `motion-safe:` gating already
established in `components/ui/*`.

---

## 3. State presentation

**Loading — four treatments today, unify to one.** `workspace-loading.tsx` (full-screen
spinner), `loading-overlay.tsx` (backdrop-blur modal), an inline `LoadingSpinner` pinned at
`right-4 top-20` in `app-views.tsx:213`, and `AnalysisLoading` in `resume-studio.tsx:460`.
Target: `Skeleton` shaped like the content it replaces, as the auth mount fallback now does.
Keep `loading-overlay.tsx` only for the blocking sign-out case.

**Empty states — no shared component.** Ad-hoc copy in `application-kanban.tsx:231`,
`listings-table.tsx`, `profile-client.tsx:114`, `admin-operations-dashboard.tsx:134`.
Build `components/ui/empty-state.tsx`: icon tile, heading, one sentence, optional action.
An empty result must distinguish *nothing found yet* from *filters excluded everything* —
see the zero-match bug in section 5.

**Errors.** `DataNotice` in `app-views.tsx:196` is the only shared error surface and it is
tied to `dashboard.mode`. Generalise to an `Alert` primitive (variants: info, warning, danger)
and use it for the workspace-unavailable banner, failed scrapes, and provider outages.

**Feedback.** `components/app-feedback.tsx` holds exactly one toast — `notify()` replaces the
current one, so a second event silently destroys the first. Give it a queue (max 3 visible,
FIFO) when it moves onto the primitive set.

---

## 4. Motion

Reuse `components/motion-primitives.tsx`; do not introduce new motion machinery, and do not
import `motion.` components — `MotionProvider` runs `LazyMotion` with `strict`, so only `m.`
is allowed.

- Page transitions: `MotionPage`.
- Lists and card grids: `MotionStagger` + `MotionStaggerItem`.
- Modals: migrate to `components/ui/dialog.tsx` (Radix gives focus trap, Escape, scroll lock —
  `MotionDialog` has none of these). `MotionDialog` stays only until its callers move.
- Durations and easing come from DESIGN.md; the ambient standard is 0.36s /
  `cubic-bezier(0.22, 1, 0.36, 1)` with `reducedMotion="user"`.

---

## 5. Cleanup register

Carried into Phase 4, not fixed in Phase 2:

1. **Polling storm.** `listings-table.tsx:56-95` polls a run every 1800 ms and awaits
   `onChanged()`, which calls `getDashboardClientData({ force: true })` — bypassing the 15 s
   cache in `lib/client-api.ts:20` and fanning out to six endpoints. Seven requests per cycle,
   ~2.5 s apart, observed in production DigitalOcean logs. Fix the fan-out, not the interval.
2. **Workspace-unavailable banner.** `app-views.tsx:196-211` shows the fallback whenever
   `dashboard.mode !== "api"`, so one failed sub-request downgrades the whole workspace.
   Related: `lib/api.ts:183` `getDashboardData()` is a stub that always returns
   `mode: "loading"` with empty data, so every workspace page server-renders an empty shell
   and refetches everything on the client. SSR currently contributes nothing.
3. **Tracker flicker.** `ApplicationTrackerAccessGate` (`app-views.tsx:59-102`) awaits
   `/v1/profile` then `/v1/tenants/{id}` on mount with `plan` starting `null`, so the page
   renders a spinner, then the tracker or the upgrade wall. `app-menu-bar.tsx:50-68` runs the
   same two requests independently, so the nav item pops in too. Resolve plan once, higher up.
4. **Zero-match scrapes.** Sources return 200 and listings are discarded by the relevance
   filter, which reads as "broken" to the user. Surface "N fetched, 0 matched your filters"
   with a link to widen them.
5. **Dead directories.** `app/workspace/analytics/`, `app/workspace/sources/`, `app/analytics/`,
   `app/sources/` are all empty. `components/analytics-panel.tsx` (80 lines) is not routed.
6. **Route duplication.** `/listings` and `/workspace/listings` both resolve to the same component
   (same for applications, resumes, settings, profile, job-preferences) because `app/workspace/*`
   files are one-line re-exports. Pick one canonical path and redirect the other.
7. **Unreachable onboarding.** `app/onboarding/page.tsx` is shadowed by a redirect in
   `next.config.mjs` to `/workspace/job-preferences`, and `app/onboarding-guide/` redirects to
   `/workspace`. Phase 3 owns whether the FTUE flow revives these routes; Phase 2 deliberately did
   not build a page nobody can reach.
8. **Support email.** `NEXT_PUBLIC_SUPPORT_EMAIL` is unset, so the footer and contact page
   fall back to `support@jobscraper.ai` — a domain the project does not own. Set it to the
   real address.

Not in scope for Phase 4 unless separately agreed: adopting React Query or Zustand. The
hand-rolled `lib/client-api.ts` cache is adequate once the fan-out above is fixed; revisit only
if the fix proves unworkable.

---

## 6. Suggested sequence

1. Sidebar shell + `AppFrame` i18n keys (unblocks every view, highest visible payoff).
2. Shared state primitives: `Skeleton` adoption, `EmptyState`, `Alert`, toast queue.
3. Dashboard (smallest real view, proves the pattern).
4. Listings (largest, highest traffic; carries the polling and table work).
5. Applications tracker (carries the plan-gate fix).
6. CV Studio, Preferences.
7. Settings, Profile, Admin.

Fix each cleanup item in the view that owns it rather than as a separate pass, except items 1
and 3, which are cross-cutting and should land with step 1 or 2.
