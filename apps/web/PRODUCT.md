# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Active job seekers in France, the United Kingdom, and the United States — any seniority, from students hunting internships (stage/alternance in the French market) to experienced professionals. They are tired of spending hours across job boards; they want automation they can trust with their CV and, on the paid tier, their money. Interface in English and French; job content remains in the source's language.

## Product Purpose

JobScraper automates the job search end-to-end: it searches 40+ configured sources (official government/aggregator APIs and public company ATS feeds), normalizes and deduplicates listings, scores each one against the user's CV (compatibility %), and tracks applications through a follow-up CRM. Success = the user spends minutes per day instead of hours, applies to better-fitting roles, and never loses track of an application.

## Positioning

The full search→apply pipeline in one personal tool: find, rank, track, follow up. Job boards list; aggregators aggregate; JobScraper runs the whole pipeline for one person — automated discovery, CV-aware ranking, and application operations — like personal recruiting ops. (Confirmed by owner 2026-07-31.)

## Operating Context

- Web app: Next.js on Vercel (www.jobscraper.app) + FastAPI backend on DigitalOcean (api.jobscraper.app). Clerk auth, Stripe billing.
- Tiers: Free ($0, 3 ad-supported manual scrape starts per rolling 24 h when rewarded ads are enabled), Pro ($15/mo, ad-free + 3-hour automatic monitoring + Application Tracker), Enterprise (contact).
- Primary usage is desktop/laptop sessions during active job hunting; mobile layouts exist and matter for checking results.
- Light and dark themes both first-class; EN/FR locale switching independent of job-search location.

## Capabilities and Constraints

- Sources: official APIs (France Travail, USAJOBS, Adzuna, Reed, Jooble), no-key remote feeds (Remotive, Remote OK, Jobicy), public ATS feeds for named companies (Greenhouse, Lever, Ashby, SmartRecruiters, Teamtailor). Restricted sources stay disabled without an authorized path — a deliberate legal-safety stance.
- Listings are filtered for role/location/work-type relevance before saving; scraped job content is never translated.
- CV Studio: upload CV → AI analysis → compatibility scoring of every listing.
- Application Tracker (kanban: saved/applied/offered…) is Pro-gated.
- Landing page demo reads live public ATS feeds with direct original job links; displayed links are health-checked on a 24 h cache.
- Terminology: "sources", "listings", "scrape start", "compatibility", "target roles".

## Brand Commitments

- The name **"JobScraper"** is fixed.
- Everything else — the spider/crawler motif, the current logo mark (`public/brand/jobscraper-mark.png`), and the palette — is explicitly open to challenge and replacement (owner decision, 2026-07-31).
- **Standing visual preference (owner, 2026-07-31): the modern premium-SaaS canon, executed at agency craft level.** Peer set whose craft is the bar: Linear, Stripe, Framer, Vercel, Raycast, Notion. Binding characteristics: soft neutral grounds (white / off-white / very light gray) with near-black text and low-saturation soft-blue accents; exceptional whitespace and generous max-width (1280–1440px); typography as the primary design element (large editorial headlines, strong hierarchy, short paragraphs); large radii, fine borders, almost-invisible shadows, layered/floating cards; bento and alternating asymmetric section compositions rather than repeated stacked card rows; thin consistent outline icons; subtle motion only (6–10px card movement, fades on scroll, gentle lift on buttons, 60fps). Explicitly excluded: heavy glassmorphism, excessive blur, neumorphism, harsh or saturated color, template-like repetition, exaggerated animation.
- The authenticated workspace must inherit this same language with no visual disconnect (large side navigation, rounded panels, beautiful tables, clean forms, real empty states and loading skeletons).

## Evidence on Hand

- Real, verifiable listings in the landing demo (live public ATS feeds, direct original links) — the "no placeholder links" claim is genuine and demonstrable.
- "40+ sources scanned" claim backed by the source catalog.
- **No testimonials, case studies, press mentions, or user counts exist. Future work must not fabricate any.**

## Product Principles

1. **Automation earns trust through honesty** — real listings, direct original links, and transparent outcomes (say "0 matched" rather than look broken).
2. **The pipeline is the product** — every surface serves the find → rank → apply → follow-up continuity; no dead ends.
3. **Respect the source** — legal-safe collection, content kept in its published language, credit and link to the original.
4. **Time returned is the metric** — zero-lag interactions; every screen should reduce the user's effort, never add ceremony.
5. **The free tier is a real product** — ad-supported, not crippled; Pro sells itself through automation and the tracker, not through artificial walls.

## Accessibility & Inclusion

Reduced-motion preference honored globally (established pattern). Keyboard focus visibility is a committed upgrade (focus-visible idiom) in the Phase 2 redesign. EN/FR copy parity is mandatory on every surface.
