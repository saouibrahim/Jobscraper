# Billing and Settings — planned work

Specified by the user on 2026-08-04. **None of it is built.** Recorded before implementation
per the rule in `docs/BACKLOG.md` §0.

---

## 1. Downgrade does not show when the plan actually changes

**Bug.** A Pro user who switches back to Free should be told **"your plan will change on
&lt;date&gt;"** — the end of the period they have already paid for, roughly a month out.
Today the change reads as immediate.

This matters because Stripe already does the right thing. A cancellation sets
`cancel_at_period_end`, so the user keeps Pro until the period closes. Only the UI is wrong,
which produces two bad outcomes: a user believes they lost access they still have, or they
expect a refund that is not coming. Both generate support tickets and both are avoidable.

*Where to look:* `apps/web/components/billing-settings.tsx` for what renders after a plan
change, and whether the API exposes `current_period_end` at all — it may need adding to the
tenant billing payload before the UI can show anything.

*Done when:* a downgrade states the exact date access ends, and the plan badge continues to
show Pro until then.

**Adjacent, verify at the same time.** `refreshWorkspaceSession` had a staleness bug fixed
in `735f08b`; billing is its other caller. Confirm that a Stripe upgrade now unlocks the Pro
surfaces without a hard reload, since that path had the same defect and no reporter.

---

## 2. Settings revamp

The user's words: *"the whole settings of the site needs a revamp and needs to be more
professional."*

**Do not treat this as a restyle.** Phase 4 Step 7 already migrated all six settings
surfaces onto the primitive set — cards, spacing and typography are current. So the
complaint is about something else: most likely information architecture, missing depth, or
the settings reading as a thin set of toggles rather than the control surface of a paid
product.

**Ask first.** "What feels unprofessional about it?" is a cheaper question than a
speculative redesign, and this is the second time the answer would have changed the work
substantially.

Candidates worth raising, not assumptions: no account deletion confirmation flow, no data
export, no session or device management, no notification preferences, no billing history or
invoices, no team/seat management on a plan tier that advertises seats.

---

## 3. Yearly subscription, and possibly a one-time purchase

### Yearly — straightforward, already half-planned
`docs/launch/one-week-launch-plan.md` already recommends an annual Pro price, and the Stripe
plumbing takes a second price ID for `growth`. It lifts lifetime value, brings cash forward,
and matches what competitors do. The only real work is the pricing toggle on `/pricing`,
a second price ID, and making `lib/pricing.ts` carry both intervals.

### One-time purchase — the structural problem, stated plainly
**This is hard to make profitable here, and the reason is worth understanding before
modelling it.**

JobScraper's costs are **recurring per active user**. Every scrape run burns DigitalOcean
CPU, and Phase 5's HTML scraping — headless Chromium, per the Stage 5 cost gate — will raise
that materially. A single payment funds unlimited future runs, so the arithmetic inverts:
the heaviest, longest-lived users are the least profitable, and they are also the ones most
likely to buy. Recurring cost wants recurring revenue.

It can work if the one-time purchase buys something **bounded**:

- **A credit pack** — N scrape runs, no expiry. Cost scales with what was sold.
- **Lifetime access to a static feature** — CV analysis or export, where the marginal cost
  of continuing to serve it is near zero.
- **A founding-supporter tier** — priced high, capped in quantity, sold as early backing
  rather than as good value. Real, but it is fundraising, not a pricing model.

What does *not* work is "pay once, scrape forever", which is the version most people mean.

**This is a starting position, not a conclusion.** The honest answer needs the numbers the
user is already gathering: per-run infrastructure cost, ad revenue per free user, and
expected retention. `apps/web/lib/pricing.ts` records that 14,98 EUR is provisional pending
exactly that study. Do the cost model first; it answers this question and the Stage 5 gate
together.

---

## 4. The Pro value proposition reads as weak — user, 2026-08-04

The user, looking at their own pricing page: *"I am starting to see as if its not worth it
to get the pro version."*

Take that seriously. If the person who built it cannot see the case, a visitor with fifteen
seconds certainly cannot.

**The diagnosis is probably not the copy.** Pro today advertises monitoring, broader
coverage, no ads, CV scoring, priority support and the Application Tracker. Rewriting those
bullets harder will not help, because the differences a job seeker would actually pay for
are the ones not built yet:

- ~200 listings versus 10 (§ the listing-limits spec in
  `docs/plans/phase-5-scraping-engine.md` Stage 1.5)
- free tier limited to the *best* matches by CV score, so the cap feels like curation rather
  than a wall
- pagination, so 200 is browsable rather than a dump

Until those ship, the honest Pro pitch is "the same product with fewer restrictions", which
is a weak thing to charge for. Once they ship, the pitch is "we search everything and rank
it against your CV" — a different claim entirely.

**So the sequencing is: build the differentiator, then write the copy.** Doing it the other
way round produces marketing the product cannot honour, which is worse than plain copy.

Revisit alongside the cost study, since the same work decides both what Pro *is* and what it
should cost.
