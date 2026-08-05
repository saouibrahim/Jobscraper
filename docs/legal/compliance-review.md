# JobScraper — Legal surface compliance review

**Not legal advice.** This is an engineering-side audit of what the product's legal pages,
consent flows and code actually say and do, written so that a qualified French lawyer
(avocat, ideally with a CNIL/IT-law practice) can triage it quickly. Nothing here is a legal
opinion, nothing here has been verified against case law or CNIL enforcement practice, and
several findings turn on judgement calls that only counsel can make. Everything that follows
was derived from reading the repository at commit `d16e20f` on branch `redesign/phase-2`; I
could not inspect the live site, the Stripe dashboard, the Google Ad Manager account, any
signed DPA, or any internal register. Where I could not verify something, I say so.

Regulation references are given so the lawyer can check them; the article numbering was
written from memory and should be confirmed.

---

## Scope of what was actually reviewed

| Reviewed | Not reviewed / could not verify |
| --- | --- |
| `apps/web/lib/legal-content.ts` (all five documents, EN + FR) | Live rendered pages at jobscraper.app |
| `apps/web/app/{terms,privacy,cookies,refund-policy,legal-notice}/page.tsx` | Production env var values (`NEXT_PUBLIC_LEGAL_*`) |
| `apps/web/components/legal-acceptance-gate.tsx` + `messages/extended/{en,fr}.json` | Signed DPAs with any subprocessor |
| `apps/web/components/google-analytics.tsx` (cookie banner + consent mode) | Art. 30 register, DPIA, breach procedure — **none exist in the repo** |
| `apps/web/components/rewarded-scrape-button.tsx` (ad loading path) | Stripe Checkout as actually configured in the dashboard |
| `apps/web/app/api/support-tickets/route.ts`, `components/contact-form.tsx` | Google Ad Manager / AdSense account settings |
| `services/api/app/billing.py`, `services/*/app/observability.py` | Whether the operating entity is incorporated yet |
| `apps/web/app/pricing/page.tsx`, `components/billing-settings.tsx` | Actual data residency of Supabase / storage buckets |

Two structural notes before the findings:

- `docs/legal/` was **empty** before this file. There is no record of processing activities
  (Art. 30), no DPIA, no data-retention schedule, no subprocessor register, no breach
  procedure, and no DPA inventory anywhere in the repository. Several findings below are
  "the policy promises X and nothing in the codebase implements X".
- The five legal documents are generated from one TypeScript module with six interpolated
  variables (`supportEmail`, `legalEntity`, `jurisdiction`, `legalAddress`, `registration`,
  `hostingProvider` — `apps/web/lib/legal-content.ts:11-18`). Every finding about missing
  identity information is therefore a *schema* gap as much as a config gap: there is no field
  for a telephone number, a publication director, share capital, or the host's address, so
  setting an env var cannot fix it.

---

## Blocking before launch

### B1. The mentions légales do not satisfy Art. 6 III LCEN — and the page cannot currently be made to

**Files:** `apps/web/lib/legal-content.ts:236-265` (EN `notice`), `:475-504` (FR `notice`);
`apps/web/app/legal-notice/page.tsx:17-30`.

Art. 6 III-1 of Loi n° 2004-575 du 21 juin 2004 (LCEN) requires a professional publisher of
an online public communication service to make available *au public*, "dans un standard
ouvert", the following. Art. 6 VI makes non-compliance punishable by up to one year's
imprisonment and a €75,000 fine (€375,000 for a legal person under Art. 131-38 Code pénal).
Art. R123-237 Code de commerce and Art. L221-5 Code de la consommation add further items for
a trading company and for distance contracts respectively.

Required vs. present:

| Required | Source | In the page? |
| --- | --- | --- |
| Dénomination ou raison sociale | LCEN 6 III-1 b) | Interpolated `legalEntity`, **defaults to the string `"JobScraper"`** — a brand, not a raison sociale |
| Forme juridique (SAS, SASU, SARL, EI…) | R123-237 C. com. | **Absent — no field exists** |
| Capital social | R123-237 C. com. | **Absent — no field exists** |
| Adresse du siège social | LCEN 6 III-1 b) | `legalAddress`, **defaults to "Business address available on invoices and contractual documents"** — i.e. a refusal to publish it |
| Numéro de téléphone | LCEN 6 III-1 b) | **Absent — no field exists in `LegalVariables`** |
| Numéro RCS + ville du greffe / SIREN / SIRET | R123-237 C. com. | Collapsed into free-text `registration`, **defaults to "Registration details will be published when the operating entity is finalized"** |
| Numéro de TVA intracommunautaire | Art. 19 LCEN, L221-5 C. conso | **Absent — no field exists** |
| Nom du directeur de la publication | LCEN 6 III-1 c) | **Absent — no field exists.** The page instead says the *company* "is responsible for publication" (`legal-content.ts:252-255`); the statute requires a named natural person |
| Nom, dénomination, **adresse et numéro de téléphone de l'hébergeur** | LCEN 6 III-1 d) | Only a provider *name* via `hostingProvider`, defaulting to `"Vercel and DigitalOcean"`. **No address, no phone.** |

The defaults matter because they are not obviously-broken placeholders — they are polite
sentences that will render as finished copy if `NEXT_PUBLIC_LEGAL_*` is unset in production,
exactly as `NEXT_PUBLIC_SUPPORT_EMAIL` is unset today (see B2). I could not verify the
production env, so this may already be partly configured; but the missing fields cannot be.

**What needs to change:** extend `LegalVariables` with `legalForm`, `shareCapital`,
`phone`, `vatNumber`, `rcsNumber`, `siret`, `publicationDirector`, `hostName`,
`hostAddress`, `hostPhone`; render them as a labelled definition list in section 1 and 2 of
`notice`; and make the build fail (or the page refuse to render) if any is empty in
production rather than silently substituting prose. The host details for the two providers
are published and can simply be hard-coded — Vercel Inc., 440 N Barranca Ave #4133, Covina,
CA 91723, and DigitalOcean LLC, 105 Edgeview Drive, Suite 425, Broomfield, CO 80021 — but
confirm current addresses before publishing.

### B2. Every legal page publishes a contact address at a domain the company does not own

**Files:** `apps/web/app/{terms,privacy,cookies,refund-policy,legal-notice}/page.tsx:19-20`,
`apps/web/app/contact/page.tsx:17`, `apps/web/components/site-footer.tsx:9`,
`.env.example:9`, `docker-compose.yml:152`.

All seven call sites read `process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai"`,
and the variable is unset in `.env.example` — it is *set to the wrong value* there, which
means the fallback is not even the only failure mode. The company owns `jobscraper.app`.

That address is the sole contact route published for:

- privacy and data-subject-rights requests — `legal-content.ts:108` (§1 "Who Controls Your
  Data"), `:149` (§9 "Your Rights"), `:164` (§13);
- billing disputes and cancellation when self-service fails — `:214`, `:219`, `:232`;
- legal, security and IP notices — `:254`;
- questions on the Terms and the Cookie Policy — `:97`, `:195`.

Legal exposure, in rough order of severity:

1. **GDPR Art. 12(2)** requires the controller to *facilitate* the exercise of data-subject
   rights, and Art. 12(3) starts a one-month response clock on *receipt* of a request. A
   published address that bounces (or worse, silently delivers to a third party) means
   requests are never received and never answered. In CNIL's enforcement practice, failure to
   respond to access/erasure requests is one of the most common grounds for a sanction, and
   the controller cannot rely on "we never got it" when it published the address itself.
2. **Art. 6 III-1 b) LCEN and Art. L221-5 4° C. conso** require contact details "permettant
   d'entrer en contact rapidement et de communiquer directement". A non-deliverable address
   does not.
3. **Domain-squatting risk, which is the genuinely dangerous one.** `jobscraper.ai` is
   registrable by anyone. A third party who registers it and enables catch-all receives:
   CV-bearing DSARs, identity-verification material the policy says it may request
   (`legal-content.ts:149`), billing disputes containing card-tail and invoice data, and
   security-vulnerability reports. That is a personal-data breach under Art. 4(12) caused by
   the controller's own published configuration, notifiable under Art. 33, and it happens
   without any attacker touching the company's systems.
4. **Refund policy §4** invites users to send disputes "within 14 days of the charge"
   (`:219`). If a user does so to a dead address and the company then refuses a refund as
   out-of-time, that is a straightforward unfair-practice argument under Art. L121-1
   C. conso.

**What needs to change:** set `NEXT_PUBLIC_SUPPORT_EMAIL=support@jobscraper.app` in every
environment *and* in `.env.example` and `docker-compose.yml`; then delete the `?? "..."`
fallbacks entirely — a legal page that renders a plausible-looking wrong address is worse
than one that fails to build. If a fallback is unavoidable, make it
`support@jobscraper.app`. Separately, consider a distinct `privacy@jobscraper.app` for
Art. 12 requests so DSAR clocks are not buried in general support volume. Defensively,
register `jobscraper.ai` if the price is trivial, purely to deny it to others.

### B3. The consent gate — the screen whose acceptance is legally recorded — still names Railway, in both locales

**Files:** `apps/web/messages/extended/en.json:172`, `apps/web/messages/extended/fr.json:172`;
rendered by `apps/web/components/legal-acceptance-gate.tsx:122`.

Commit `d16e20f` ("Stop naming Railway as a live subprocessor") corrected
`legal-content.ts:134` and `:373`. It did **not** reach the gate copy:

> `"processingTwo": "Service providers may include Clerk, Vercel, Railway, Supabase, Stripe,
> storage providers, and the AI provider selected by JobScraper."`

and identically in French. This is materially worse than the same error in the privacy
policy, because this is the text displayed immediately above the two checkboxes whose state
is POSTed to `POST /v1/legal/acceptance` and stored as the acceptance record
(`services/api/app/api/v1/router.py:270-283`; `legal-content.ts:158-161` describes the
record). The information on which consent/acknowledgement was obtained is wrong at the moment
of obtaining it, which goes to Art. 7(2) (the request must be intelligible and accurate) and
Art. 13(1)(e).

It also omits DigitalOcean, Sentry, Discord, Google, and Resend, and names "storage
providers" and "the AI provider" without identifying either.

**What needs to change:** rewrite `processingTwo` in both locales to match the corrected
policy list, and — better — stop duplicating the list in two places. Derive the gate's
provider sentence from the same source as `legal-content.ts` so a future correction cannot
land in one and not the other. A grep for `Railway` in `apps/web` should return only
`apps/web/railway.json` when this is done.

### B4. The subprocessor list is still incomplete against the actual stack

**File:** `apps/web/lib/legal-content.ts:134` (EN), `:373` (FR).

Current text: *"Current infrastructure may include Clerk, Vercel, DigitalOcean, Supabase,
Stripe, Google Analytics, Google Ad Manager, and the model provider selected by the
JobScraper administrator."*

Verified against the code, the following process personal data and are **not named**:

| Missing | Evidence | What it receives |
| --- | --- | --- |
| **Sentry** (Functional Software Inc., US) | `services/{api,ai,scraper}/app/observability.py`, `.env.example:131-139`, `NEXT_PUBLIC_SENTRY_DSN` in the browser | Error events, IP (browser SDK), URLs, user agent |
| **Discord** (Discord Inc., US) | `apps/web/app/api/support-tickets/route.ts:41-47` | **User email, page URL, full user agent, and free-text support messages**, pushed to a webhook. The contact form routes every message here (`components/contact-form.tsx:33-40`) |
| **Resend** (US) | `.env.example:144-147` (`JOBSCRAPER_API_RESEND_API_KEY`, `EMAIL_FROM`) | Recipient email addresses and message bodies |
| The AI provider, **by name** | `.env.example:152-158` defaults to `AI_PROVIDER=openai`, `AI_MODEL=gpt-4o-mini`; `services/ai/app/provider.py:43` sends CV text | **CV free text** — the highest-risk category in the product |

Discord is the one I would raise first with counsel. It is a consumer chat platform being
used as a ticketing system; support messages from job seekers routinely contain CV details,
salary information, and health or disability context when explaining a problem. Nothing in
any of the five documents mentions it, and I found no evidence of a DPA.

Naming the AI provider only as "the model provider selected by the JobScraper administrator"
does not satisfy Art. 13(1)(e) ("the recipients or categories of recipients"). A category
would be acceptable if the category were meaningful; "whichever one an admin picked" is not,
and EDPB guidance on Art. 28(2)/(3) sub-processor changes assumes the data subject can find
out who is processing their data today.

Two smaller accuracy points on the same sentence: it names **Google Ad Manager**, and the
code confirms that (`rewarded-scrape-button.tsx:340` loads
`securepubads.g.doubleclick.net/tag/js/gpt.js`, which is GPT/Ad Manager, not AdSense). The
brief describes the ad stack as AdSense. **The policy matches the code and the brief is the
thing that is wrong** — but confirm which product the account is actually monetised through,
because the EU User Consent Policy obligations differ in detail. Second, "may include" is
weak drafting for a list that Art. 13 expects to be current; "currently uses" plus a dated
list, or a linked subprocessor page with a change-notification commitment, is the standard
shape.

**What needs to change:** add Sentry, Discord (or replace it with a processor that has a
usable DPA), Resend, and the named AI provider; state each one's role and country; commit to
a notification mechanism for additions. Confirm a DPA is signed with each, since Art. 28(3)
requires one and none is recorded in the repo.

### B5. The rewarded-ad path loads Google's ad tag without checking advertising consent

**Files:** `apps/web/components/rewarded-scrape-button.tsx:15-18`, `:126-146`, `:312-346`;
`apps/web/components/google-analytics.tsx:104-134`.

The cookie manager stores a three-way preference (`necessary` / `analytics` / `advertising`,
`google-analytics.tsx:14-19`) and defaults `advertising` to false. But `advertising` is
**never read outside that component**. `RewardedScrapeButton` gates only on env flags:

```ts
const rewardedAdsEnabled =
  process.env.NEXT_PUBLIC_REWARDED_ADS_ENABLED === "true" &&
  process.env.NEXT_PUBLIC_REWARDED_ADS_LIVE === "true" &&
  process.env.NEXT_PUBLIC_ADS_CONSENT_READY === "true";
```

`NEXT_PUBLIC_ADS_CONSENT_READY` is a build-time deployment switch, not a per-user consent
signal. When a free user clicks through, `loadGooglePublisherTag()` injects `gpt.js`
unconditionally, and Ad Manager will then read and write on the terminal equipment.

Compounding it: the Google consent-mode defaults are declared **inside the analytics
branch** (`google-analytics.tsx:104-118`) — the `<Script>` block only renders when
`measurementId && preferences?.analytics`. So a user who refused analytics but triggers a
rewarded ad gets `gpt.js` with **no `gtag('consent','default', …)` ever having run**, i.e.
the most permissive interpretation rather than a denial.

This engages Art. 82 of the Loi Informatique et Libertés (the French transposition of
ePrivacy Art. 5(3)) — prior consent for any reading or writing on terminal equipment that is
not strictly necessary for the requested service — which is CNIL's most actively enforced
provision and does not require any GDPR analysis to bite. It also engages Google's EU User
Consent Policy, breach of which is a contractual matter with Google on top of the regulatory
one.

**What needs to change:** export a `hasAdvertisingConsent()` reader from
`google-analytics.tsx` and require it in `rewardedAdsEnabled`; if consent is absent, the
"watch an ad" affordance should open the cookie manager rather than the ad. Move the
`gtag('consent','default', {…: 'denied'})` call out of the analytics branch so it runs on
every page load before any Google tag can load. Note the parallel question in Q6 below about
whether conditioning a feature on watching an ad is itself lawful.

### B6. The privacy policy states no retention period and no criteria, and nothing implements one

**Files:** `apps/web/lib/legal-content.ts:142-146` (EN §8), `:381-385` (FR §8).

The three sentences are: retained "while your account is active and for a limited period
afterward"; deleted data removed "without undue delay, subject to limited backup,
fraud-prevention, and legal-retention requirements"; and "specific retention periods may vary
by data category and contractual requirements."

Art. 13(2)(a) requires "the period for which the personal data will be stored, or if that is
not possible, the criteria used to determine that period". "A limited period" is neither.
"May vary by data category" promises criteria and then declines to give them.

I also searched for any implementation — no scheduled purge, no TTL, no retention column,
nothing in `services/api/app`. The only deletion path is user-initiated
(`components/account-settings.tsx:199-221` → `DELETE /v1/profile/account`,
`services/api/app/api/v1/router.py:286-293`), and even that is currently backed by
`InMemoryRepository`, so I could not verify what it does against the real database.

**What needs to change:** decide and publish concrete figures per category — e.g. CV files
and extracted text: *X* months after last login or immediately on deletion; account data:
30 days after deletion for restore; billing records: 10 years (Art. L123-22 C. com. requires
10 years for accounting records, which is a legal-obligation basis worth stating explicitly);
security logs: 6-12 months (CNIL's usual guidance for connection logs is 6 months); backups:
state the rolling window. Then implement at least the CV and log purges, because a published
retention period you do not enforce is a worse position than a vague one.

### B7. The international-transfer disclosure does not meet Art. 13(1)(f)

**Files:** `apps/web/lib/legal-content.ts:138-141` (EN §7), `:377-380` (FR §7).

> "Some providers may process data outside your country. Where required, we rely on
> recognized transfer mechanisms, contractual safeguards, adequacy decisions, or another
> lawful basis. Contact us for information about safeguards relevant to your account and
> location."

Art. 13(1)(f) requires the controller to state *the fact* of the transfer, *the specific*
Art. 46/47 safeguard relied on, and *the means by which to obtain a copy*. Listing all four
possible mechanisms disjunctively communicates nothing, and "contact us" is not "the means by
which to obtain a copy" when the address does not work (B2).

Concretely, the following recipients are US-established and the policy names none of them as
such: Clerk, Stripe, Sentry, Discord, Google (Analytics + Ad Manager), Resend, OpenAI (as the
default AI provider), and Vercel. DigitalOcean is US-incorporated even though the App
Platform region is London, which is exactly the sort of distinction that needs stating rather
than implying. Post-*Schrems II* and post-DPF, the correct disclosure differs per recipient
(EU-US Data Privacy Framework certification vs. 2021 SCCs plus a transfer impact assessment),
and I found no transfer impact assessment in the repo.

**What needs to change:** replace §7 with a per-recipient table — recipient, country,
mechanism (DPF certification / SCC module 2 / adequacy), and a working address to request the
safeguards. Verify each provider's current DPF certification status individually; several
have changed status since 2023.

### B8. Pro is advertised at two different prices

**Files:** `apps/web/app/pricing/page.tsx:36` — `price: "$15"`;
`apps/web/components/billing-settings.tsx:55` — `price: "$49"`.

Both are hard-coded display strings, decoupled from the Stripe Price object that actually
charges the card (`services/api/app/billing.py:57-99` resolves `price_id` from env and never
reads the amount back). So there are three independent sources of truth for the price and
nothing reconciles them. A user who signs up from `/pricing` at $15 and later sees $49 in
billing settings — or is charged something else again — has a clean misleading-commercial-
practice claim under Art. L121-2 C. conso, and the pre-contractual information duty in
Art. L111-1 1° is not met by a figure that contradicts another page of the same site.

Two related French-market defects on the same surface:

- The price is shown in **USD** with no VAT statement. Art. L112-1 C. conso and Arrêté du
  3 décembre 1987 require prices displayed to French consumers to be in euros and **TTC**
  (VAT-inclusive). A French SaaS selling B2C to French consumers displaying "$15/month" is
  non-compliant on both counts. `services/api/app/billing.py:70-79` sets no `automatic_tax`,
  no `tax_id_collection`, and `billing_address_collection: "auto"`, so I could not verify
  that VAT is being computed or that customer location is being evidenced for OSS purposes
  at all.
- Nothing on `/pricing` discloses that the subscription auto-renews. That disclosure exists
  only in `legal-content.ts:66` (Terms §7) and `:208-211` (Refund §2). See H6.

**What needs to change:** derive both displays from a single source (ideally the Stripe Price
via a server call, or at minimum one shared constant); display EUR TTC for the French locale;
put the renewal terms next to the price.

---

## High priority

### H1. A CV is treated everywhere as ordinary personal data; it very often is not

**Files:** `apps/web/lib/legal-content.ts:114` (EN §2), `:353` (FR §2), `:117-121` (§3 legal
bases), `:122-126` (§4 AI processing).

§2 enumerates what CV data contains — "uploaded files, extracted text, work history,
education, skills, languages, contact details contained in the document, analysis results" —
and stops there. §3 lists the Art. 6 bases (contract, consent, legal obligation, legitimate
interests). **Art. 9 is not mentioned in either locale, in any document.**

The problem is that the user uploads a free-text file the company does not control the
contents of. French and UK CVs routinely disclose: RQTH status or a disability mention
(health — Art. 9(1)); trade-union roles, which are commonly listed as experience in France
(union membership); volunteering for a religious or political organisation; nationality and
photograph, which remain conventional on French CVs and can reveal racial or ethnic origin;
and *mentions* of parental leave or health-related career gaps. The AI service then sends
this text verbatim to a third-party model provider (`services/ai/app/provider.py:43`,
`:153-154`).

Whether this makes the processing "special category" is genuinely contested — see Q1 — but
the current documents do not even acknowledge the question. If Art. 9 applies, the only
plausible exception is Art. 9(2)(a) explicit consent, which must be *explicit* and specific
to the special-category processing, and a single "I understand that JobScraper must process
the data I submit" checkbox (`messages/extended/en.json:176`) is not it.

**What needs to change (interim, pending counsel):** add a §2 paragraph acknowledging that a
CV may contain special-category data, state that the user is asked not to include it and how
to redact it, and add a separate explicit-consent control at the CV-upload step rather than
at the terms gate. Consider a server-side redaction pass before the AI call — the code
already has the shape of one (`provider.py:27-40` strips email addresses and contact lines
from the *prompt output* instructions, and `observability.py:6-30` scrubs `resume`/`cv_text`
from Sentry), so extending it to strip a photograph and known special-category markers before
transmission is not a large change and materially improves the Art. 9 position.

### H2. Profiling is disclosed defensively but the Art. 13(2)(f) and Art. 35 obligations are unaddressed

**Files:** `apps/web/lib/legal-content.ts:122-126` (EN §4), `:361-365` (FR §4).

The policy says: *"The current product does not use automated processing to make a legally
significant employment decision on behalf of an employer."*

I think that sentence is **substantively right**, and I want to say so plainly rather than
flag it reflexively. Art. 22(1) bites on a decision "based solely on automated processing …
which produces legal effects concerning him or her or similarly significantly affects him or
her". Here the scoring ranks *job listings for the job seeker*; the data subject is the
beneficiary and the decision-maker, no employer receives the score, and no application is
submitted automatically (`legal-content.ts:58` and `:297` both disclaim auto-apply, and I
found no auto-apply code). The Art. 22 risk in this product is a *future* risk that
materialises the moment an Enterprise customer — "schools, academies, training centers, and
placement teams", per `messages/extended/en.json` Pricing.enterpriseBody — uses the ranking
to allocate placements to candidates. At that point the school is a controller making a
significant decision, and the analysis inverts.

What *is* missing today:

- **Art. 4(4) profiling** is happening regardless of Art. 22. Art. 13(2)(f) requires, where
  automated decision-making including profiling exists, "meaningful information about the
  logic involved". The policy says the outputs are "recommendations" and stops. Even on the
  view that Art. 22 does not apply, disclosing the logic at a high level (what features the
  score uses, that it is an LLM, that it is not deterministic) is cheap and defensible.
- **Art. 35 DPIA.** CNIL's published list of processing requiring a DPIA includes, among its
  criteria, large-scale processing of sensitive data and evaluation/scoring of individuals;
  CNIL guidance treats two or more of its nine criteria as triggering the obligation. This
  processing plausibly meets *scoring/evaluation*, *sensitive data* (per H1), *data
  concerning vulnerable persons* (job seekers are frequently cited as an economically
  vulnerable category), and *innovative use of technology* (LLM analysis). That is four. **No
  DPIA exists in the repository.** This is the finding I would rate highest after the B-list,
  because a DPIA is a documentation obligation the company can discharge itself, and its
  absence is the first thing CNIL asks for.
- **Art. 30 records.** Same — no register exists. Under Art. 30(5) the sub-250-employee
  exemption is disapplied where processing involves special categories or is not occasional,
  and this is both.

### H3. A UK representative is probably required and is not named

The company is established in France with no UK establishment (per the brief) and targets UK
users. Art. 27 UK GDPR requires a UK representative unless the processing is occasional, does
not include large-scale special-category processing, and is unlikely to result in a risk. CV
processing at scale plausibly fails that exemption on the same reasoning as H1.

Nothing in the privacy policy names a UK representative, and Art. 13(1)(a) UK GDPR requires
the representative's identity and contact details where one is designated.

Note the converse is *fine*: because the controller is established in France, no Art. 27 EU
representative is needed, and the lead supervisory authority is CNIL. That does not need
fixing — but the policy should say so, since it currently tells users only to contact "your
local data-protection authority" (`legal-content.ts:149`) without naming CNIL or the ICO.

PECR applies to the UK cookie/ad behaviour on the same terms as B5; fixing B5 fixes both.

### H4. Folding terms acceptance into onboarding step 1 (Phase 3) — the bundling is the problem, not the wizard

**Files:** `docs/design/ftue-blueprint.md:103-109`;
`apps/web/components/legal-acceptance-gate.tsx:130-145`;
`services/api/app/api/v1/router.py:270-283`;
`apps/web/messages/extended/en.json:175-176`.

The blueprint's plan — render the same acceptance controls as step 1 of `/workspace/welcome`
instead of a separate modal — is, on its own, **neutral to GDPR validity**. Nothing in
Art. 7 requires consent to be collected in a modal rather than a wizard step. The wizard is
arguably better: it is a distinct, named step rather than a dialog the user dismisses to get
somewhere.

The real issue is the one that already exists and would be carried forward unchanged. Look at
what the two checkboxes actually do:

- Checkbox 1: *"I agree to the Terms of Service and confirm that I have read the Privacy
  Policy."*
- Checkbox 2: *"I understand that JobScraper must process the data I submit to analyze my CV,
  find jobs, rank matches, and track applications."*

And the server rejects the request unless **both** are true
(`router.py:271-277`), while the client disables the button unless both are true
(`legal-acceptance-gate.tsx:158`).

Three separate observations, which counsel should keep apart:

1. **Checkbox 1 is contract formation, not consent.** Accepting terms is Art. 6(1)(b)
   territory and a mandatory checkbox is entirely normal. No GDPR granularity requirement
   applies to it. This part is fine.
2. **Checkbox 2 is not consent either — and it is drafted as though it might be.** It says "I
   understand that JobScraper *must* process…", which is an acknowledgement of
   necessity-for-contract, not a freely-given permission. That is arguably the *correct*
   characterisation: analysing the CV to rank jobs is the service the user asked for, so
   Art. 6(1)(b) is the honest basis and consent is the wrong tool. But if it is not consent,
   dressing it as a mandatory tick suggests to the user that they are consenting, which cuts
   against Art. 5(1)(a) transparency and Recital 43. The EDPB's consistent position
   (Guidelines 05/2020) is that presenting a non-consent basis as a consent request is itself
   a transparency failure.
3. **Where granularity genuinely is required, it is already handled separately, and well.**
   Analytics and advertising are consent-based and live in an independent cookie manager with
   per-purpose toggles (`google-analytics.tsx:190-210`), and both the policy
   (`legal-content.ts:136`) and the gate copy state that accepting the Terms does not opt the
   user into either. That is exactly the unbundling Art. 7(4) is aimed at, and it is the
   strongest part of the current design.

**So: is bundling two checkboxes defensible?** My reading is that it is defensible *as
drafted for the two things it covers*, because neither is Art. 6(1)(a) consent — but it is
fragile, because it looks like consent, and because it will stop being defensible the moment
H1 is addressed. If Art. 9 special-category processing needs Art. 9(2)(a) explicit consent,
that consent must be separate, specific, refusable, and must not block account creation —
which means it belongs at the **CV upload step (step 2 of the wizard), not step 1**, and the
user must be able to decline it and still use the product without CV analysis. Conveniently,
the blueprint already makes step 2 skippable (`ftue-blueprint.md:112-116`), so the
architecture supports this; the consent control just needs to be attached to it.

**What needs to change in Phase 3:** (a) keep the two checkboxes but relabel checkbox 2 so it
reads as information rather than permission, or drop it and rely on a clear pre-contractual
notice; (b) add a genuinely separate, genuinely optional explicit-consent control at the CV
step; (c) ensure "skip" at the CV step leaves a fully usable product, since a skip that
cripples the service is what turns optional consent back into a condition of service under
Art. 7(4); (d) version and record what was displayed, not just that acceptance occurred —
see H5.

### H5. Consent records are weak on both sides

**Cookie consent** is stored only in `window.localStorage` under
`jobscraper.cookiePreferences.v1` (`google-analytics.tsx:8`, `:92`). It never reaches the
server. Art. 7(1) requires the controller to *be able to demonstrate* that consent was given;
a value on the user's own device, which the user can edit and which the controller cannot
read after the fact, demonstrates nothing. CNIL expects controllers to retain proof of
consent (its recommendation of 17 September 2020 addresses this directly). It also stores no
version of the banner text that was shown, and there is no expiry — CNIL recommends
re-soliciting at intervals (commonly cited as six months) and the code will honour a 2026
choice indefinitely.

**Legal acceptance** does better: `legal-content.ts:158-161` promises to record account
identifier, acceptance time, and versions, and `router.py:278-282` does record
`CURRENT_TERMS_VERSION` / `CURRENT_PRIVACY_VERSION`. But it does not record which *locale* or
which *rendered text* the user saw — which, given B3 (the gate text is factually wrong today)
and the FR/EN divergences in W1, is the thing that would matter in a dispute.

**What needs to change:** persist cookie consent server-side against the account (or a
pseudonymous ID pre-login) with timestamp, banner version, and the exact choices; add an
expiry; record locale alongside the legal acceptance record.

### H6. Withdrawal rights and auto-renewal are described in the abstract, and no mechanism implements either

**Files:** `apps/web/lib/legal-content.ts:221-225` (EN §5), `:460-464` (FR §5);
`:208-211` / `:447-450` (§2 Automatic Renewal); `services/api/app/billing.py:70-79`.

Refund §5 says consumers "in some jurisdictions may have a statutory right to withdraw …
within a specified period", and that if they request immediate performance, "applicable law
may permit a proportionate charge or may affect the withdrawal right after full performance."

For a French consumer this is not optional or vague. Art. L221-18 C. conso gives a
**14-day droit de rétractation**. Art. L221-25 provides that where the consumer asks for
performance to begin during that period, they owe a proportionate amount for what was
supplied. Art. L221-28 13° removes the right entirely for digital content not supplied on a
tangible medium **only if** performance began with the consumer's *prior express consent*
**and** their *express acknowledgement that they thereby lose the right of withdrawal* —
and, since the 2022 reforms, the trader must provide confirmation of that agreement on a
durable medium (Art. L221-13).

None of that machinery exists. The Stripe Checkout session
(`billing.py:70-79`) sets no `consent_collection`, no
`custom_text.terms_of_service_acceptance`, and nothing captures the L221-28 13°
acknowledgement. There is also no withdrawal form (formulaire type de rétractation), which
Art. L221-5 2° requires be provided.

Separately, §2 "Automatic Renewal" says renewal information "will be communicated in advance"
only "where required". For French consumers, Art. L215-1 C. conso requires the trader to
inform the consumer, **between three and one month before** the renewal deadline, of their
ability not to renew — and Art. L215-1 al. 3 lets the consumer terminate free of charge at
any time from the renewal date if that notice was not given. I found no renewal-reminder
email anywhere in the codebase.

For US users, several state Automatic Renewal Laws (California BPC §17601 et seq. is the
strictest, and New York, Colorado and others now have analogues) require clear-and-
conspicuous pre-checkout disclosure of the renewal terms, affirmative consent to them
specifically, post-purchase acknowledgement, and — under the California amendments — a
cancellation mechanism at least as easy as the sign-up mechanism. The Stripe customer portal
(`billing.py:105-118`) plausibly satisfies the last point; the first three are not
implemented. The FTC's "click-to-cancel" rule is in flux and its status should be checked
with counsel rather than assumed.

**What needs to change:** implement the L221-28 13° express waiver as an explicit checkbox
before payment (Stripe's `consent_collection` + `custom_text` can carry it), email a durable-
medium confirmation, publish a withdrawal form, add a pre-renewal reminder job for French
consumers, and rewrite §5 to state the French position concretely instead of hedging across
all jurisdictions at once.

### H7. The "English version controls" clause is risky against French consumers

**Files:** `apps/web/lib/legal-content.ts:92` (EN §12), `:331` (FR §12).

> "Translations may be provided for convenience. Unless mandatory local law requires
> otherwise, the English version controls if translated wording conflicts."

For a France-first B2C product this is doubly exposed. The Toubon law (Loi n° 94-665 du
4 août 1994, Art. 2) requires French in the offer and presentation of goods and services in
France. Art. L211-1 C. conso requires consumer contract terms to be presented clearly and
comprehensibly and provides that ambiguity is interpreted **in favour of the consumer** —
which is the opposite of what this clause tries to achieve. A term that makes a
foreign-language version prevail over the one the French consumer actually read is a strong
candidate for the *clause abusive* analysis under Art. L212-1, and the Commission des clauses
abusives has taken a dim view of comparable terms.

The self-limiting phrase "unless mandatory local law requires otherwise" helps but does not
cure it, because the clause still communicates to the consumer that the English text wins.

**What needs to change:** for French consumers, state that the French version governs. If a
single controlling language is commercially necessary, scope the English-prevails clause to
B2B/Enterprise contracts only.

### H8. No age gate anywhere, and the free tier serves video ads

**Files:** `apps/web/app/signup/page.tsx` (no age field), `apps/web/components/auth-panel.tsx`
(Clerk widget, no age collection), `apps/web/lib/legal-content.ts:155-157` / `:394-396`
(Children).

The policy says the service "is not intended for children under 16, or a higher minimum age
where required by local law. We do not knowingly collect children's personal data without
appropriate authorization." There is no mechanism behind that sentence: no date-of-birth
field, no self-declaration checkbox, no Clerk age attribute.

Three angles:

- **France**, per Art. 45 of the loi Informatique et Libertés, sets the digital-consent age
  at **15**, not 16. The policy's "16" is more conservative and so not unlawful, but it is
  factually wrong about the applicable threshold and inconsistent with the product's actual
  audience — French *alternance* and *stage* seekers, which the FTUE blueprint explicitly
  targets (`ftue-blueprint.md:123-125`), routinely include 15-to-17-year-olds. So the product
  is deliberately marketed to a cohort the privacy policy says it does not serve.
- **COPPA** (US, under 13) requires verifiable parental consent before collecting personal
  information from children, and serving behaviourally-targeted ads to a child triggers it.
  With no age signal at all, the company cannot claim it had no actual knowledge if a 12-year
  old signs up.
- **Rewarded video to minors.** Google's policies restrict personalised advertising to
  under-18s, and `gpt.js` is loaded without any `tagForChildDirectedTreatment` /
  `tagForUnderAgeOfConsent` signal being set (`rewarded-scrape-button.tsx:229-310`).

**What needs to change:** add a self-declared age or date-of-birth at sign-up; align the
policy's stated minimum with the French 15 (or keep 16 and *enforce* it); if minors are an
intended audience, set Ad Manager's under-age-of-consent flags and treat those accounts as
non-personalised-ads-only.

### H9. Terms §12 describes one checkbox; the gate has two mandatory ones

**Files:** `apps/web/lib/legal-content.ts:90` (EN), `:329` (FR);
`apps/web/components/legal-acceptance-gate.tsx:130-145`.

> "Selecting the acceptance checkbox and continuing creates an electronic record that you
> accepted the displayed versions of these Terms and the Privacy Policy."

Singular, in both locales. The implementation requires two, one of which purports to cover
data processing rather than the Terms. Under Art. 1174-1177 Code civil the electronic
contract-formation evidence should describe what actually happened. This is minor on its own
but it is the same defect class as B3 — the documents and the gate drift apart because
neither is derived from the other — and Phase 3 will move the gate again.

---

## Worth fixing

### W1. FR/EN parity — better than expected, with four small omissions

I compared all five documents clause by clause. **The French and English texts say
substantively the same things**, section headings correspond one-to-one, and no clause is
present in one locale and absent from the other. That is a genuinely good result and I want
to record it rather than manufacture a finding.

Four places where the French drops a phrase the English carries. None changes a legal
position; all are worth a five-minute fix since France is the primary market and the French
text is the one French consumers will rely on (see H7):

| Doc | EN | FR | Missing |
| --- | --- | --- | --- |
| Terms §7, `:67` vs `:306` | "…may differ by plan **and are shown in the product or pricing page**" | "…peuvent varier selon le forfait." | Where to find the limits |
| Privacy §4, `:124` vs `:363` | "review generated content before relying on it **or sending it to an employer**" | "avant de l'utiliser" | The employer-facing warning |
| Cookies §3, `:185` vs `:424` | "withdraw Analytics permission at any time **through Cookie settings**" | "à tout moment" | The route to withdrawal — which matters, because Art. 7(3) requires withdrawal to be as easy as giving |
| Cookie banner body, `messages/extended/en.json` vs `fr.json` CookieConsent.body | "advertising storage **may support** free-plan rewarded ads **in the future**" | "le stockage publicitaire **pourra financer les recherches gratuites**" | The English is conditional and future-tense; the French asserts the funding relationship |

Also cosmetic: EN Privacy §3 is titled "Why We Process Data" while FR §3 is "Finalités et
bases juridiques". The FR title is the better one — it names the legal-basis content that
both sections actually contain.

### W2. Cookie banner — first layer is compliant on the point that matters; the styling is not

**File:** `apps/web/components/google-analytics.tsx:136-175`.

Credit where due: the banner offers **"Essential only" as a single click at the same level as
"Accept all"** (`:159-172`), both optional categories default to off, nothing loads before a
choice, and there is a persistent "Cookie settings" entry in the footer and in settings
(`site-footer.tsx:54`, `privacy-settings.tsx:12`). That is the substance of CNIL's
"refuser doit être aussi simple qu'accepter" requirement and of the 2022 Google/Facebook
sanctions, and it is met. Most products fail this; this one does not.

The remaining exposure is visual: "Accept all" is a filled primary button and "Essential
only" is an outlined secondary (`:162` vs `:169`). CNIL's recommendation asks for choices
presented in a comparable manner, and while colour asymmetry alone has not been the basis of
a sanction, it is the kind of dark-pattern argument the CNIL and the EDPB's dark-patterns
guidelines invite. Making the two buttons visually identical costs nothing.

Two smaller points on the same component: the banner is `role="dialog"` without
`aria-modal` and without a focus trap (`:136-141`), so a keyboard user can tab past it — an
accessibility defect rather than a privacy one, but the same defect class the FTUE blueprint
records as fixed for the legal gate (`ftue-blueprint.md:144-159`). And the "Customize" path
resets both drafts to `false` before opening the manager (`:149-153`), which silently
discards a previously-saved "on" — harmless today, confusing later.

### W3. No self-service data export

Privacy §9 (`legal-content.ts:148`) lists a right to "export". Account deletion is
self-service (`account-settings.tsx:192-256`, with a type-DELETE confirmation — a good
pattern), but portability is email-only. Art. 20 does not require self-service, so this is
compliant as it stands — but given that the email address currently bounces (B2), the *only*
route to portability is broken. Worth building a JSON export endpoint if only to make the
Art. 12(3) one-month deadline survivable.

### W4. Job listings may carry third-party personal data with no Art. 14 notice

`JobCreate` / `JobRead` (`services/api/app/models.py:362-396`) have no recruiter or contact
field, which is the right design and I want to note it as such. But `description` is
free text harvested from ATS feeds and public APIs, and Greenhouse/Lever postings not
uncommonly name a hiring manager or include a contact email. Where that happens the company
processes personal data not obtained from the data subject, engaging Art. 14 — for which the
Art. 14(5)(b) disproportionate-effort exemption is usually available but should be reasoned
and recorded rather than assumed.

Low risk, cheap mitigation: run the same email-stripping regex already present at
`services/ai/app/provider.py:27-30` over ingested descriptions.

### W5. Sentry is configured conservatively — no change needed

`services/{api,ai,scraper}/app/observability.py` sets `send_default_pii=False`,
`max_request_body_size="never"`, `include_local_variables=False`, and filters a
sensible sensitive-key list that explicitly includes `resume`, `cv_text`, `document_text`,
`file_content`, `cover_letter`, and `prompt` (`:6-30`). This is better than most production
setups and materially reduces the CV-leakage surface. The only action is B4 — disclose that
Sentry exists.

Caveat I could not verify: `NEXT_PUBLIC_SENTRY_DSN` means a browser-side SDK, which by
default captures IP addresses and full URLs regardless of the server config. Check the
`sentry.client.config` equivalent in the web app with the same rigour.

### W6. Legal pages are discoverable — no change needed

`app/sitemap.ts:5-24` lists `/privacy`, `/terms`, `/cookies`, `/legal-notice` and
`/refund-policy`; `app/robots.ts` allows them; `site-footer.tsx:15-21` links all five plus
cookie settings from every public page. Art. 6 III LCEN's "accès facile, direct et permanent"
is satisfied structurally. The content is the problem (B1), not the plumbing.

### W7. No DPO is named — probably correct, but record the reasoning

Art. 37(1)(b) requires a DPO where core activities consist of processing that "requires
regular and systematic monitoring of data subjects on a large scale", and 37(1)(c) where core
activities are large-scale Art. 9 processing. A pre-launch product is not at scale, so the
answer today is plausibly "no DPO required" — but that is exactly the sort of judgement that
should be written down and dated, because it will change, and because H1 makes the 37(1)(c)
limb live. If a DPO is later appointed, Art. 13(1)(b) requires the contact details in the
policy and Art. 37(7) requires notification to CNIL.

### W8. Neither policy names the supervisory authority

`legal-content.ts:149` / `:388` say only "your local data-protection authority". Naming CNIL
(3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07) and the ICO for UK users is not
strictly required by Art. 13(2)(d) but is standard, is what CNIL's own model text does, and
costs one sentence.

### W9. CCPA/CPRA is very likely not applicable yet — and the policy correctly does not claim it is

CPRA applies to a business meeting one of: >$25M annual gross revenue; buying, selling or
sharing the personal information of ≥100,000 California consumers or households; or deriving
≥50% of revenue from selling or sharing personal information. A pre-launch freemium product
meets none of these, so the absence of a "Do Not Sell or Share My Personal Information" link
is not currently a defect, and I would not spend money on a CCPA notice today.

The threshold to watch is the **third** one, not the second. The free tier's revenue is
entirely ad-derived, and disclosing identifiers to Google Ad Manager for cross-context
behavioural advertising is "sharing" as CPRA defines it. If the free tier grows and ad
revenue becomes ≥50% of total revenue, the 50% limb trips regardless of user count or company
size. Set a review trigger on that ratio rather than on headcount. Note also that Virginia,
Colorado, Connecticut, Texas and others have their own thresholds with no revenue floor in
some cases, mostly keyed to 100,000 residents' data.

---

## Questions for a French lawyer

These are the calls I do not think an engineer should make.

**Q1 — Does uploading a CV constitute Art. 9 processing, and if so, which exception?**
The company does not *seek* health, union or ethnicity data, but it receives it in free text
and transmits it to a US model provider. Is the CJEU's *OT v. Vyriausioji* line — that data
capable of *indirectly* revealing special-category information is itself special-category —
engaged when the controller neither solicits nor infers those attributes? If yes: is
Art. 9(2)(a) explicit consent workable for a service whose core function requires the CV, or
does that make consent a condition of service and therefore not freely given under
Art. 7(4)? Would a documented redaction pass before transmission change the answer? This one
determines H1, H3 (UK rep), and the DPIA analysis in H2.

**Q2 — Does match scoring engage Art. 22 today, and what changes with Enterprise?**
My reading (H2) is that it does not, because the score informs the data subject's own
decision and no employer sees it. Does that hold? And when an Enterprise customer — a school
or a placement team — uses ranking to allocate opportunities among its own candidates, does
JobScraper become a joint controller under Art. 26, and what does that require of the current
"organization may separately control information it submits" sentence at
`legal-content.ts:109`, which is the only Enterprise-controllership language in the document?

**Q3 — Is a DPIA mandatory before launch on CNIL's list?**
I count four of CNIL's nine criteria (scoring/evaluation, sensitive data, vulnerable persons,
innovative technology) against a threshold usually stated as two. Is that right, and does
CNIL's published list of processing operations subject to mandatory DPIA capture this
directly? If so it should be completed before the first French user signs up, not after.

**Q4 — Can the L221-28 13° withdrawal waiver be validly collected inside Stripe Checkout?**
The waiver has to be an express acknowledgement that the right is lost, given before
performance begins, and confirmed on a durable medium. Stripe's `consent_collection` and
`custom_text` are the natural place, but they are Stripe's UI, not the trader's. Is that
sufficient, and what exactly must the durable-medium confirmation contain? Related: for a
$15/month subscription cancelled on day 3, what proportionate amount is actually owed under
L221-25?

**Q5 — How enforceable is the English-prevails clause, and does Toubon reach a SaaS ToS?**
H7. If it is unenforceable against consumers, is it worth keeping for B2B, or does keeping it
create a *clause abusive* argument that contaminates the consumer contract?

**Q6 — Is "watch a rewarded video to run a free search" a lawful cookie wall?**
This is the question I am least able to answer. CNIL's position on *murs de traceurs* is that
they are assessed case by case and that a real alternative must exist. Here the free tier
conditions a *product feature* on watching an ad, and the ad requires consent to advertising
storage (once B5 is fixed). Is the paid tier at $15/month a "real and fair alternative" in
CNIL's sense, given the EDPB's 2024 opinion on consent-or-pay for large platforms? Does the
answer change if the free tier remains usable without the rewarded search? And does the
answer change again for the 15-to-17-year-old *alternance* audience the FTUE explicitly
targets?

**Q7 — What is the right lawful basis for sending CV text to a third-party AI provider?**
The policy currently offers contract, consent, legal obligation and legitimate interests as a
menu (`legal-content.ts:119`) without assigning one to this processing. Contract seems right
for the analysis the user requested; but does the *choice of provider* — a US company, with
model-improvement terms that vary by provider and by API tier — need its own basis and its
own disclosure? Should the policy commit to a no-training-on-customer-data term, and is that
term actually in place with whichever provider is configured? I could not verify the
provider's terms from the repo.

**Q8 — Does the Enterprise offering to "schools, academies, training centers" create
processor obligations the current documents do not contemplate?**
There is no DPA template, no Art. 28(3) processor clause set, and no sub-processor
notification mechanism anywhere in the repo. If Enterprise customers are controllers and
JobScraper is their processor for candidate data, all of that is required before the first
Enterprise contract, and the current Terms are drafted entirely as a B2C service agreement.

---

## Honest limits of this review

- I read code and copy, not the live site. Production `NEXT_PUBLIC_LEGAL_*` values may
  already contain proper company details, which would downgrade parts of B1 — though not the
  fields that do not exist.
- I did not verify a single DPA, DPF certification, or provider contract. Every statement
  about a subprocessor's transfer mechanism is an inference from its country of
  incorporation.
- `services/api/app/api/v1/router.py` is backed by `InMemoryRepository` in the paths I
  read. I could not confirm what account deletion, legal-acceptance persistence, or CV
  storage actually do against the real Supabase schema, so B6 and H5 may be better or worse
  in production than they look here.
- I did not review the scraper's compliance with each of the 26 sources' terms of use. The
  Terms push that obligation onto the user (`legal-content.ts:50`), which is a drafting
  position, not a defence for the operator; France Travail's API terms in particular have
  attribution and retention conditions (`services/api/app/market_source_inventory.py:38,51`
  acknowledges this) that should be checked against what the product does.
- All article numbers were written from memory and should be verified. The French consumer-
  code citations in particular (L215-1, L221-18, L221-25, L221-28 13°, L112-1) carry the most
  weight in the findings above and are the ones most worth double-checking.
- I have no view on whether the operating entity has been incorporated. If it has not, B1 is
  not fixable and the launch date is bounded by the greffe, not by engineering.
