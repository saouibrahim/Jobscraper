---
name: JobScraper
description: The premium-SaaS canon executed with restraint — near-white ground, one blue, and the product shown working.
colors:
  background: "hsl(240 20% 99%)"
  foreground: "hsl(220 23% 5%)"
  card: "hsl(0 0% 100%)"
  card-foreground: "hsl(220 23% 5%)"
  muted: "hsl(225 20% 96%)"
  muted-foreground: "hsl(220 9% 46%)"
  border: "hsl(220 16% 92%)"
  primary: "hsl(223 86% 58%)"
  primary-hover: "hsl(224 74% 51%)"
  primary-foreground: "hsl(0 0% 100%)"
  accent: "hsl(219 89% 96%)"
  accent-foreground: "hsl(224 64% 47%)"
  accent-border: "hsl(219 80% 92%)"
  navy: "hsl(220 23% 5%)"
  deep-blue: "hsl(224 64% 47%)"
  success: "hsl(160 84% 30%)"
  danger: "hsl(0 72% 51%)"
  ring: "hsl(223 86% 58%)"
  hero-wash: "hsl(223 86% 58% / 0.10)"
typography:
  display:
    fontFamily: "Schibsted Grotesk, var(--font-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 6vw, 4.25rem)"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Schibsted Grotesk, var(--font-sans), ui-sans-serif, sans-serif"
    fontSize: "clamp(2.25rem, 4vw, 3rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "-0.011em"
  body-large:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "-0.011em"
  label:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.84375rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "-0.018em"
  numeric:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.71875rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "normal"
rounded:
  md: "0.5rem"
  lg: "0.625rem"
  xl: "1rem"
  2xl: "1.5rem"
  3xl: "2rem"
  full: "9999px"
spacing:
  xs: "0.625rem"
  sm: "0.875rem"
  md: "1.25rem"
  lg: "1.5rem"
  xl: "2rem"
  section: "6rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.full}"
    padding: "0 1rem"
    height: "2.5rem"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-contrast:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
    rounded: "{rounded.full}"
    height: "2.5rem"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.full}"
    height: "2.5rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.full}"
    height: "2.5rem"
  button-subtle:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.full}"
    height: "2.5rem"
  button-lg:
    height: "3rem"
    padding: "0 1.5rem"
    typography: "{typography.label}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-foreground}"
    rounded: "{rounded.2xl}"
    padding: "1.5rem"
  panel:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-foreground}"
    rounded: "{rounded.3xl}"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "0 0.875rem"
    height: "2.75rem"
    typography: "{typography.label}"
  badge-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.full}"
    padding: "0.375rem 0.75rem"
  badge-neutral:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.full}"
    padding: "0.375rem 0.75rem"
  badge-success:
    textColor: "{colors.success}"
    rounded: "{rounded.full}"
    padding: "0.25rem 0.625rem"
---

# Design System: JobScraper

> **Scope.** This system describes the **public surfaces only**: landing (`app/page.tsx`), auth (`app/login`, `app/signup`, `components/auth-panel.tsx`, the Clerk appearance in `components/providers.tsx`), marketing (`app/pricing`, `app/about`, `app/contact`), the shared chrome (`components/site-header.tsx`, `components/site-footer.tsx`), the live demo (`components/landing-demo.tsx`) and the product tour (`components/product-tour.tsx`).
>
> The authenticated workspace under `app/workspace/**` inherited the tokens and the font automatically because they are global — it has **not** been redesigned. **Do not read workspace code as exemplary.** Its migration is specified in `docs/design/workspace-redesign-blueprint.md` and executes in a later phase. When building a new workspace surface, follow this document, not the workspace's current markup.

## Overview

**Creative North Star: "The Working Instrument"**

JobScraper's surface is a near-white workshop with one blue tool in it. The page's argument is that the product already works, so the hero does not describe the product — it renders it: a large floating workspace panel with ranked listings and two stat cards straddling its empty edges. Everything around that panel is deliberately quiet so the panel is the loudest thing on screen. Ground is soft neutral (`background`), ink is near-black (`foreground`), and the single low-saturation blue does load-bearing work only where the user is meant to act.

The world is the premium-SaaS canon — Linear, Stripe, Framer, Vercel, Raycast, Notion as the craft bar — taken deliberately as the standing exit after two concept-seed re-rolls (direction contract seed `77344a5b-canon`, shipped as an HTML comment in `app/layout.tsx`; grep `impeccable:direction`). Choosing the canon on purpose means the craft bar is the whole point: hairline borders instead of heavy strokes, layered near-invisible shadows instead of drop shadows, large radii, a 1280px measure, and generous vertical air (96px between major sections).

Light is the primary canvas and **dark is a designed peer, not an inversion**. Every dark value is authored independently in `.dark`, including `--hero-wash`, whose light value (10% blue) simply vanishes on near-black and so gets its own 16% opacity. The build diverges from the direction contract in one place worth naming: the contract said "Geist throughout"; the shipped build pairs Geist with Schibsted Grotesk for `h1`/`h2` because Geist alone reads as the AI-convergent default face and is Vercel's own brand font. **The build wins.**

**Key Characteristics:**
- Near-white ground, near-black ink, exactly one accent blue
- Product shown working, never described with invented proof
- Hairline 1px borders; shadows are ambient, never drop
- Fully rounded (pill) actions against large-radius surfaces
- Dark theme authored, not derived
- Motion is opt-in, gated, and small

## Colors

A near-monochrome neutral field carrying a single low-saturation blue, with green and red held back for status only.

### Primary
- **Signal Blue** (`{colors.primary}`): the one accent. Primary buttons, the active step marker in the workflow list, links in the footer, the focus ring, text selection (at 22%), and the radial `hero-wash` behind the first viewport. Nothing decorative uses it.
- **Signal Blue Pressed** (`{colors.primary-hover}`): the hover state for every primary-filled surface. Applied by the primary button variant and by a global rule on `:where(button, a[href]).bg-primary:hover` in `globals.css`, so a token-classed anchor hovers correctly without an author remembering.

### Secondary
- **Sky Tint** (`{colors.accent}`) with **Sky Ink** (`{colors.accent-foreground}`) and **Sky Hairline** (`{colors.accent-border}`): the quiet emphasis surface. Icon tiles, the accent badge, the selected nav row inside the hero panel. It is how a surface says "this one" without spending the primary blue.
- **Deep Blue** (`{colors.deep-blue}`): reserved deeper blue for ink on tinted surfaces where accent-foreground would be too light.

### Tertiary
- **Verified Green** (`{colors.success}`): status only — the live dot in the `live` badge, high fit scores (≥85), source-kind labels. Never a brand color.
- **Alert Red** (`{colors.danger}`): destructive actions and error states only.

### Neutral
- **Paper** (`{colors.background}`): the page ground. A hair cooler and lighter than pure white so cards can sit above it.
- **Ink** (`{colors.foreground}`): all primary text; also the fill of the `contrast` button.
- **Card White** (`{colors.card}`): every raised surface — cards, panels, inputs, badges, the outline button. In light theme it is pure white against Paper; that ~1% delta plus a hairline is the entire elevation story at rest.
- **Quiet Field** (`{colors.muted}`): inset regions — the hero panel's chrome bar and sidebar (at 25–40% alpha), ghost-button hover, monospace URL chips.
- **Quiet Ink** (`{colors.muted-foreground}`): secondary copy, nav links at rest, captions, placeholders (at 70%).
- **Hairline** (`{colors.border}`): every separator and outline in the system. One weight, one color.
- **Navy** (`{colors.navy}`): dialog scrim base (at 50%). Tracks `foreground` in both themes.

### Named Rules

**The One Blue Rule.** There is exactly one accent hue. If a surface needs emphasis and blue is already spoken for, reach for Sky Tint or a hairline — never a second hue. Green and red are status, not palette.

**The Authored-Dark Rule.** Dark is not an inversion. Any new token must be authored in both `:root` and `.dark` in `app/globals.css`, and any value that depends on ground luminance (washes, glows, scrims) gets a per-theme value rather than an alpha that "should work in both."

**The Indirection Rule.** Colors are HSL triplets consumed through `hsl(var(--x) / <alpha-value>)` in `tailwind.config.ts`. Always use the Tailwind token class (`bg-card`, `text-muted-foreground`, `border-border`). Never write a hex, and never write `hsl(var(--x))` by hand in a component.

## Typography

**Display Font:** Schibsted Grotesk (`--font-display`, loaded via `next/font/google` with `latin` + `latin-ext` subsets, `display: swap`)
**Body / UI Font:** Geist Sans (`--font-sans`, from the `geist` package)
**Numeric / Mono Font:** Geist Mono (`--font-mono`)

**Character:** Geist is the workhorse — dense tables, tabular fit scores, form labels — and it is deliberately not allowed to carry the identity, because Geist alone reads as the AI-convergent SaaS default and is Vercel's own brand font. Schibsted Grotesk takes `h1` and `h2` only, via a base rule in `globals.css`, so headlines have a voice that the rest of the interface doesn't spend. `latin-ext` is not optional: the French locale needs the accented glyphs.

Body copy carries a global `-0.011em` letter-spacing; headings tighten to `-0.03em` at the base rule and to `-0.035em` (`tracking-tightest`) on the hero.

### Hierarchy
- **Display** (600, `2.75rem` → `4.25rem`, line-height `1.04`, `-0.035em`): the hero headline. One per page, never two.
- **Headline** (600, `2.25rem` → `3rem`, line-height `1.08`, `-0.03em`): section headings (`h2`). Display face.
- **Title** (500, `1.5rem`, `-0.03em`): card headings (`h3`), dialog titles. Body face — the display face stops at `h2`.
- **Body Large** (400, `1.125rem`, `leading-relaxed`): the hero's supporting paragraph and each section's lede. Capped at `max-w-xl` / `max-w-2xl`.
- **Body** (400, `1rem`, `leading-relaxed`): card prose, capped by container.
- **Label** (500, `13.5px`–`14.5px`, `-0.018em`): nav links, form labels, dense list rows, assurance lines.
- **Numeric** (Geist Mono, `11.5px`–`12px`): fit scores, step numbers, source-kind tags, the URL chip in the panel chrome. Mono is for figures and machine strings only, never for prose.

### Named Rules

**The Two-Face Rule.** Schibsted Grotesk renders `h1` and `h2`. Everything else — including `h3` and card titles — is Geist. Do not apply `font-display` to a body element to "make it feel important."

**The No-Kicker Rule.** Never place an eyebrow, kicker, or small uppercase label directly above a heading as a lead-in. Nine of these were written and all nine were removed in review; the heading opens the section by itself. (Small uppercase labels remain legal as *column headings* in the footer and the panel sidebar, where nothing follows them as a headline.)

**The Parity Rule.** Every string ships EN and FR. French runs roughly 20% longer, so headline and button widths must be checked in French. The pricing CTA required `whitespace-normal` with `h-auto min-h-12` because the button base sets `whitespace-nowrap` (`app/pricing/page.tsx:120`) — that is the sanctioned escape hatch when a translated label must wrap.

## Layout

A single centered column system on a `1280px` (`max-w-7xl`) outer measure, with `px-4 sm:px-6 lg:px-8` gutters at every level. Narrower measures are used deliberately, not incidentally: `max-w-3xl` for the hero's copy stack, `max-w-2xl` / `max-w-xl` for section ledes and prose, `max-w-6xl` for the site header and footer (the chrome sits *inside* the content measure, which is what makes the hero panel read as wider than the page).

Vertical rhythm is coarse and consistent: `py-24` (96px) for major content sections, `py-20` (80px) for the hero and the source strip, `py-16` for the footer. Inside surfaces, spacing steps are `p-8` for feature cards, `p-6` for card slots and dialogs, `px-5 py-4` for dense list rows, and `gap-5` between grid children.

Compositions alternate rather than repeat: a centered hero, an asymmetric `1.35fr / 1fr` bento under it, a `0.85fr / 1.15fr` split for the workflow, a full-width card for the close. Breakpoints in use are Tailwind's defaults — `sm` 640, `md` 768, `lg` 1024 — with `lg` doing the real work: the hero panel's stat cards, the sidebar, and multi-column grids all appear at `lg`.

**The Server-Rendered Landing Rule.** The landing page stays a server component. Interactivity is pushed into leaf client components (`LandingDemo`, `SiteHeader`, motion primitives); do not convert `app/page.tsx` to `"use client"`.

## Elevation & Depth

The system is **layered, not lifted**. Depth comes from a three-step ambient shadow ramp plus a hairline border, never from a hard offset. Every shadow is soft, large-radius, and low-alpha; in dark theme the ramp is re-authored with black at much higher alpha because the light-theme values are invisible on a near-black ground.

### Shadow Vocabulary
- **shadow-1** (`0 1px 2px hsl(220 23% 12% / 0.04)`): the resting hairline lift. Cards, inputs, badges with the `outline` variant, the source-strip chips.
- **shadow-2** (`--shadow-2`, two layers, `0.04` + `0.12`): filled actions — primary, contrast and danger buttons.
- **shadow-3** (`--shadow-3`, two layers, `0.03` + `0.18`): the floating tier. The hero `Panel`, the stat cards that straddle its edges, dialog content, the Clerk auth card.
- **shadow-soft**: a legacy alias for `shadow-2`. It exists because older surfaces reference it; do not use it in new code.
- **shadow-panel** (in `tailwind.config.ts`): an inset-highlight variant retained for the workspace's dark panels. Not part of the public system.

### Named Rules

**The Ambient-Only Rule.** Shadows are diffuse, offset only downward, and never hard-edged. A hard offset shadow (`box-shadow: 4px 4px 0`) belongs to a neobrutalist world; this is not one.

**The Border-First Rule.** Every raised surface carries a 1px `border-border` hairline *and* a shadow. The hairline is what holds the surface together in dark theme, where the shadow does almost nothing; the shadow is what holds it together in light theme, where the border nearly disappears. Neither alone is sufficient.

## Shapes

Corners are generous and stratified by role, and the stratification is the form language:

- **Pill** (`rounded-full`): everything you can press or that labels a state — all button variants, all badges, the live dot, the dialog's close affordance, the source-strip chips.
- **Extra-large** (`2rem`, `rounded-3xl`): the floating tier — the hero `Panel`, dialog content, the Clerk card, the auth mount fallback.
- **Large** (`1.5rem`, `rounded-2xl`): standard `Card` and the hero's stat cards.
- **Medium** (`1rem`, `rounded-xl`): inputs, textareas, selects, icon tiles, inset list rows, mobile nav rows, and the icon button in the header (which overrides pill to `rounded-xl`).
- **Small** (`0.625rem`, `rounded-lg`): chips and nav pills inside a panel, step markers, focus-ring clipping on bare links.

Borders are always 1px and always `border-border` (or `border-accent-border` on tinted surfaces). There are no dividers other than borders — no `<hr>`, no colored rules, no double strokes. Nothing in the system uses a gradient except the hero's radial `hero-wash`, which is a background atmosphere, not a fill.

## Components

Primitives live in `apps/web/components/ui/*.tsx`. **Use them.** The character across all of them is restrained and tactile: small, quick, physical responses to input, nothing that draws attention to itself at rest.

### Buttons — `components/ui/button.tsx`
Confident but quiet; a pill that presses.
- **Shape:** fully rounded pill (`rounded-full`), `font-medium tracking-tight`, `whitespace-nowrap`, icons auto-sized to 16px via `[&_svg]:size-4`.
- **Sizes:** `sm` 36px / `md` 40px (default) / `lg` 48px / `icon` 40×40.
- **Variants:** `primary` (blue fill, `shadow-2`), `contrast` (ink fill on paper — the header's "Start free"), `outline` (card fill + hairline), `ghost` (quiet ink, muted hover), `subtle` (Sky Tint), `danger`.
- **Hover:** filled variants lift 1px (`motion-safe:hover:-translate-y-px`) and shift to `primary-hover`; outline/ghost move to `bg-muted`.
- **Active:** presses down 1px, plus a global `scale(0.96)` on all buttons and links under `prefers-reduced-motion: no-preference`.
- **Focus:** `focus-visible:ring-2 ring-ring/60` with `ring-offset-2 ring-offset-background`.
- **Composition:** `asChild` via Radix `Slot` — wrap a `next/link` in `<Button asChild>` rather than restyling an anchor.

### Cards & Panels — `components/ui/card.tsx`
- **`Card`:** `rounded-2xl`, hairline border, `bg-card`, `shadow-1`. The default content surface. Internal padding is `p-8` for feature cards; the `CardHeader` / `CardContent` / `CardFooter` slots use `p-6`.
- **`Panel`:** `rounded-3xl`, hairline border, `shadow-3`, `overflow-hidden`. The floating product-mockup surface. `overflow-hidden` is load-bearing — it clips the panel's internal chrome bar and row list to the corner radius.
- **`CardTitle`** is an `h3` at `text-lg font-medium tracking-tight`; **`CardDescription`** is `text-sm leading-relaxed text-muted-foreground`.

### Inputs — `components/ui/input.tsx`
Calm fields that respond by tightening, not glowing.
- **Style:** `rounded-xl`, hairline border, `bg-card`, `shadow-1`, 44px tall (`h-11`), `px-3.5`, `text-sm`. Placeholder is `muted-foreground/70`.
- **Focus:** border shifts to `primary` and a soft `ring-2 ring-ring/30` appears — a lighter ring than buttons get, because the border is already moving.
- **Disabled:** `cursor-not-allowed opacity-60`.
- **`Textarea`** (min 112px, `leading-relaxed`) and **`Select`** (`pr-9`, pointer cursor) share the exported `fieldClass`. If you must build a field the primitive doesn't cover, import `fieldClass` — do not retype the string.

### Badges — `components/ui/badge.tsx`
- **Style:** pill, 1px border, `font-medium tracking-tight`; `sm` (11.5px) and `md` (12.5px) sizes.
- **Variants:** `accent` (default, Sky Tint), `neutral`, `outline` (card + `shadow-1`), `success`, `danger`.
- **`live` prop:** prepends a 6px green dot with a 3px `success/16` halo ring. This is the system's only "status pulse" device and it is static — it does not animate.
- Fit scores use `variant="success"` above 85 and `neutral` below, with `font-mono`.

### Dialog — `components/ui/dialog.tsx`
Radix owns focus trapping, Escape and scroll lock; the entrance is pure CSS (`animate-dialog-in`, 240ms `cubic-bezier(0.22, 1, 0.36, 1)`) so it stays out of the motion bundle. Content is `rounded-3xl` / `shadow-3` on a `bg-navy/50 backdrop-blur-[2px]` scrim. All animations are `motion-safe:` gated. (`MotionDialog` in `motion-primitives.tsx` predates this and still serves its existing callers; new dialogs use the Radix one.)

### Navigation — `components/site-header.tsx`
Sticky, 72px tall, `bg-background/80` with `backdrop-blur-md` and a bottom hairline; inside a `max-w-6xl` measure. Links are `14.5px` `muted-foreground`, moving to `foreground` on hover, each with its own `focus-visible` ring at `ring-offset-4`. The right cluster is language switcher, theme toggle, `outline` login, `contrast` "Start free". Below `md` the nav collapses to an icon button that expands a height-animated `m.nav` panel with full-width rows.

### The Hero Panel (signature)
The defining composition: a `Panel` containing a fake browser chrome bar (three `size-2.5` border-colored dots and a mono URL chip on `bg-muted/40`), a `13rem` sidebar on `bg-muted/25` with one Sky-Tint-selected row, and a list of ranked rows separated by hairlines with mono fit-score badges. Two `shadow-3` stat cards are absolutely positioned to straddle the panel's edges — `-top-7 right-12` over the chrome bar's empty right end and `-bottom-7 left-12` over the bottom rule. **Those two positions are the only ones that don't cover a row.** Both are `hidden lg:block`. The rows are illustrative and the panel says so with a `neutral` "Example" badge.

### Motion — `components/motion-provider.tsx`, `components/motion-primitives.tsx`
`LazyMotion` runs with `features={domAnimation}` and **`strict`**: only `m.*` components are legal. Importing `motion.div` breaks the build contract — always `import { m } from "motion/react"`. `MotionConfig` sets `reducedMotion="user"` and a default `0.36s` `[0.22, 1, 0.36, 1]` transition.

The vocabulary is small and low-amplitude: `MotionReveal` (fade from 0.92 opacity, ≤12px rise, 0.48s), `MotionStagger` / `MotionStaggerItem` (0.075s children stagger, 14px rise), `MotionCard` (−4px hover, 0.985 tap), `MotionProgress`, `MotionPage`. Every primitive calls `useReducedMotion()` and sets `initial={false}` when reduced motion is on; CSS-driven motion is gated with `motion-safe:` and the global `prefers-reduced-motion: reduce` block collapses all durations to 0.01ms.

**The Nothing-Enters-From-Nowhere Rule.** Reveals start at 0.92 opacity and travel at most 12–18px. Elements are already legible before they finish moving; nothing slides in from off-screen and nothing enters at opacity 0 except staggered list children.

### Third-Party Bridge (Clerk)
`apps/web/lib/design-tokens.ts` mirrors seven token values (`background`, `card`, `foreground`, `mutedForeground`, `border`, `primary`, `danger`) as `hsl()` literals per theme, because Clerk parses `appearance.variables` colors to derive its own shades and rejects `var()`. **This is the one sanctioned duplication in the codebase.** `scripts/check-design-tokens.mjs` fails the build if it drifts from `globals.css`.

To change a color safely: edit `app/globals.css` first, then update the matching entry in `lib/design-tokens.ts`, then run `npm run check`. Everything Clerk renders as a plain element is styled through `appearance.elements` with Tailwind token classes (`bg-card`, `border-border`, `rounded-full`, `shadow-3`), so it stays theme-live; only the seven derived colors go through the literals.

## Do's and Don'ts

### Do:
- **Do** import from `components/ui/*` — `Button`, `Card`, `Panel`, `Input`, `Textarea`, `Select`, `Label`, `Badge`, `Dialog`, `Skeleton`. Compose links as `<Button asChild><Link/></Button>`.
- **Do** reach for the exported `fieldClass` when a field shape isn't covered by `Input` / `Textarea` / `Select`.
- **Do** use Tailwind token classes for every color, so the surface follows the theme automatically.
- **Do** use `focus-visible:` for all focus treatment — `ring-2 ring-ring/60` with a `ring-offset` on the background. Every interactive element in the system, including bare links in the header and footer, carries one.
- **Do** gate motion: `motion-safe:` for CSS, `useReducedMotion()` for JS, `m.*` only.
- **Do** author every new token in both `:root` and `.dark`, and give luminance-dependent values (washes, scrims, glows) a per-theme value.
- **Do** check every string in French. Assume ~20% more width; use `whitespace-normal` with `h-auto min-h-*` when a translated CTA must wrap.
- **Do** keep proof honest: name real job sources, mark illustrative data "Example."

### Don't:
- **Don't** re-declare a card, input, or button inline. The old code did this in every file — divergent radii, borders, and heights across pages was the result. If a primitive is wrong, fix the primitive.
- **Don't** hardcode a hex or a raw `hsl()` in a component. The Clerk appearance once did, and its dark value silently disagreed with the dark palette. The only file allowed to hold color literals is `lib/design-tokens.ts`, and `npm run check` guards it.
- **Don't** select behaviour by comparing a translated label to an English string. `app/about/page.tsx` chose its icons that way and silently broke the moment the page was translated. Key off a stable identifier, never off display copy.
- **Don't** name a font in config without loading it. `Inter` sat in `tailwind.config.ts` for months while the app rendered in system fonts. A `fontFamily` entry must point at a variable that a `next/font` (or `geist`) call actually defines in `app/layout.tsx`.
- **Don't** add a kicker or eyebrow above a heading. All nine were removed in review.
- **Don't** import `motion.*` — `LazyMotion strict` will throw. Use `m.*`.
- **Don't** introduce a second accent hue, a hard offset shadow, an icon font or glyph icon (icons are Lucide SVGs), or a system display face.
- **Don't** invent commercial proof: no testimonials, no customer logos, no metrics the product cannot substantiate. The logo strip lists sources JobScraper genuinely reads.
- **Don't** convert `app/page.tsx` to a client component.
- **Don't** use `shadow-soft` or `shadow-panel` in new public surfaces; they are legacy and workspace-scoped respectively.
- **Don't** copy patterns out of `app/workspace/**`. The workspace has not been redesigned yet.
