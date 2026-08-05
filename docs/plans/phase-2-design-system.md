> Recovered 2026-08-03 from session transcript `a412a591-1c21-4df4-b2f4-ad76be15d0c8`.
> Claude Code plan-mode plans are never written to disk — they live only in the
> session that produced them. This one was nearly lost, and the phase map in
> `docs/BACKLOG.md` had already been rebuilt incorrectly from commit messages
> because of it. Archived verbatim; not edited to match what shipped.

# Phase 2: Design System & UI Overhaul

(Phase 1 executed and closed except the soak-gated Railway deletion — handled out-of-band tomorrow.)

## Context

JobScraper's frontend reads "AI-generated stock Tailwind": the Inter font is named but **never loaded** (no next/font — app renders in system fonts), the palette is stock blue-600/teal-500, there's a radius/shadow monoculture, and **no component library exists** (no shadcn/Radix/cva; buttons/inputs/cards re-declared inline in 72 files). Phase 2 makes it premium: Impeccable proposes 2–3 comps (user picks), then a real foundation (loaded font pair, token overhaul, `components/ui/*` primitives), a landing/auth/first-run rebuild, marketing restyle, and a workspace-redesign **blueprint** (execution = Phase 4). User decisions: comps-first direction; roadmap scope (workspace = doc only); full shadcn-style foundation approved; **no functional bug fixes** (polling storm + tracker flicker stay in Phase 4).

Constraints throughout: EN/FR in every commit that touches copy (FR runs ~20% longer — check overflow); light+dark first-class; LazyMotion `m.` only; landing stays server-rendered; `scripts/check-auth-integration.mjs` grep-invariants must survive or be deliberately updated; Higgsfield budget = 10 free credits (≈1 hero asset + 1 retry, spent only after direction lock, only if the comp calls for raster art); Vercel auto-deploys `main` → all work on branch `redesign/phase-2` with preview-URL review, merging per stage so `main` stays shippable.

## Branch/rollback
`redesign/phase-2` off `main`; tag `pre-phase2-ui` first. Merge per completed stage after its verification + user gate. Rollback = `git revert -m 1 <merge-sha>`.

## Stage 0 — Baseline (½ d)
Branch + tag; confirm `npm run check` green; screenshot the live site (landing, login/signup, pricing/about/contact, workspace views) in light+dark × EN+FR (workspace: one locale ok); Lighthouse baseline for `/` (perf, CLS, LCP); write the current-idiom inventory note for Impeccable (canonical card/input/button classes, token values from `apps/web/app/globals.css`).

## Stage 1 — Direction via Impeccable (1–2 d, USER GATE)
`/impeccable` with: live URL + screenshots, token file, idiom note, product brief ("premium, distinctive, not AI-looking"), hard constraints (both themes, HSL var architecture retained, `m.` only, landing static, minimal raster). Produce **2–3 comps**, each covering the same 3 surfaces (landing hero + section, auth panel, card-dense fragment). **User picks** → one critique iteration if needed → written **direction contract**: full HSL palette under existing var names (`:root` + `.dark`, plus new vars like `--ring`), font pair, radius/shadow/spacing/type scales, motion character, imagery approach (default: CSS/SVG hero, keep Higgsfield credits in reserve).

## Stage 2 — Foundation (2–3 d) — the one global-blast-radius merge
1. Deps: `class-variance-authority`, `clsx`, `tailwind-merge`, Radix `react-dialog`/`react-label`/`react-slot` only (select/checkbox deferred until a stage needs them). No shadcn CLI — hand-rolled in shadcn style. `lib/utils.ts` → `cn()`.
2. **next/font** in `app/layout.tsx`: two variable fonts as `--font-sans`/`--font-display` (`display: swap`, subsets latin + latin-ext for FR), wired into `tailwind.config.ts`; remove hardcoded Inter stack from `globals.css`; verify no FOUC/hydration clash with the anti-FOUC theme script.
3. **Token overhaul** in `globals.css`: substitute direction-contract HSL values under existing var names (both themes), add new vars + radius scale in tailwind config. `theme-provider.tsx` stays.
4. **`components/ui/*`**: button (cva variants + `asChild` via Slot), card, input, textarea, label, badge, dialog (delegating animation to existing `MotionDialog` in `components/motion-primitives.tsx`), skeleton. All use **`focus-visible:`** ring idiom + reduced-motion respect.
5. No page migrations here — token/font swap re-skins everything automatically.

**Verify**: check green; preview click-through of ALL pages in light+dark × EN+FR (re-skin applied, nothing broken, no FOUT); first-load JS delta vs baseline is a few KB; light user gate before merge (changes production look globally).

## Stage 3 — Landing rebuild (2–3 d, USER GATE)
`app/page.tsx` stays a server component. (1) Own commit: delete dead hidden hero mock (lines 68–135) + `Home.hiddenDemo` strings from BOTH locale files. (2) Restyle `site-header.tsx`/`site-footer.tsx` (shared with Stage 5). (3) New hero per comp; fix hardcoded `"JobScraper"` h1 → i18n both locales; rebuild `hero-crawler-scene` CSS or spend Higgsfield credits (1 asset + 1 retry max, `next/image` with explicit dims for CLS). (4) Metrics/capabilities/workflow sections on Card/Badge + `MotionReveal`/`Stagger`. (5) `landing-demo.tsx`: restyle only — keep `/api/demo-jobs` behavior + client boundary; loading → Skeleton. Copy lands in both locales per commit.

**Verify**: check green; preview in 4 combos; FR overflow; Lighthouse vs baseline (CLS ≤, LCP not regressed); `/` still static in build route table; user gate.

## Stage 4 — Auth + first-run (1–2 d)
1. Redesign `app/login`, `app/signup`, `auth-panel.tsx` shell around Clerk. **Keep grep-invariants** (SignIn/SignUp `fallback={<AuthMountFallback` ×2, no `onClickCapture`, no `9000` timer, gate keeps `if (!isLoaded)`/`if (!userId)`, providers keep `signInUrl="/login"`/`signUpUrl="/signup"`) or update `scripts/check-auth-integration.mjs` in the same commit. Restyle `AuthMountFallback` with Skeleton.
2. Clerk appearance from tokens, not hex dupes: replace hardcoded hex in `components/providers.tsx` (~39–47, incl. dark-mode mismatch) with `"hsl(var(--…))"` values (verify Clerk resolves `var()` on preview; fallback: single `lib/design-tokens.ts` source) + `appearance.elements` to match `ui/` primitives.
3. Restyle `product-tour.tsx` (card chrome, buttons, progress) keeping `data-tour` keys, persistence, aria.
4. Onboarding page: **defer** — `/onboarding` is unreachable (next.config redirect) and FTUE flow is Phase 3; note in blueprint.

**Verify**: run `node scripts/check-auth-integration.mjs` directly; real sign-in/up smoke on preview (hash routing); Clerk widget matches shell in both themes; tour run-through with cleared localStorage; reduced-motion.

## Stage 5 — Marketing restyle (1 d)
Pricing 3-plan cards on Card/Badge/Button (highlighted per comp); about + contact restyle; `contact-form.tsx` → primitives; legal pages inherit tokens (fix only if broken); both locales. **Verify**: check green; preview 4 combos; FR overflow on pricing.

## Stage 6 — Workspace redesign BLUEPRINT (doc only, 1–2 d)
Write `docs/design/workspace-redesign-blueprint.md`: shell/nav concept (topbar vs sidebar per comp; replace `app-frame.tsx` hardcoded-English-Set title translation with keys); per-view migration map (dashboard 317 / listings 842 / kanban 412 / resume-studio 687 / preferences 731 / settings / profile / admin → which `ui/` primitives + which NEW primitives Phase 4 adds, with Radix package per primitive); state standardization (one Skeleton loading pattern replacing 4 treatments, shared EmptyState spec, error pattern, toast evolution); motion standards; cleanup register (empty dirs `app/workspace/{analytics,sources}` + top-level, polling storm/tracker flicker → Phase 4); Phase-4 sequencing suggestion (shell → dashboard → listings → rest). **Verify**: every workspace view covered; user review.

## Stage 7 — DESIGN.md (½–1 d)
Run `impeccable-documenter` on the shipped result → `apps/web/DESIGN.md` (tokens both themes, font loading, scales, primitive inventory + usage rules, motion, focus-visible/a11y, i18n copy rules, Clerk theming, "what not to do"). Pointer from contributor docs. Optionally `impeccable-finish-reviewer` critique pass. **Verify**: spot-check 5 tokens + 3 primitives against source.

## Stage 8 — Final review (½ d, USER GATE)
Full preview walkthrough (marketing + auth + tour + workspace sanity) in 4 combos; final Lighthouse + `npm run check` + auth script; before/after pairs; user approval → merge, confirm prod deploy, tag `phase2-ui-complete`, delete branch.

## Exclusions
Bugs (polling storm, tracker flicker) → Phase 4 · workspace execution → Phase 4 · FTUE flow/routes → Phase 3 · data-layer (React Query etc.) → blueprint note only · Higgsfield beyond budgeted hero → no.

## Critical files
`apps/web/app/globals.css` · `apps/web/app/layout.tsx` · `apps/web/tailwind.config.ts` · `apps/web/app/page.tsx` (dead code 68–135) · `apps/web/components/providers.tsx` (Clerk hex ~39–47) · `scripts/check-auth-integration.mjs` (invariants) · `apps/web/components/motion-primitives.tsx` (reuse, don't replace)
