# Restricted Source Authorization Guide

Last reviewed: June 20, 2026.

The country catalog repeats three restricted platforms: LinkedIn, Indeed, and
Glassdoor. They are stored in `source_catalog`, but remain inactive. None
provides an instant, unrestricted job-search API key suitable for JobScraper.

## 1. LinkedIn

Application:
https://business.linkedin.com/hire/ats-partners/partner-application

Documentation:
https://learn.microsoft.com/en-us/linkedin/talent/apply-connect/apply-connect-overview

Terms:
https://www.linkedin.com/legal/user-agreement

Steps:

1. Prepare the JobScraper website, legal entity, product description, customer
   count, five largest customers, regions, and estimated daily active jobs.
2. Apply as a LinkedIn Talent Solutions partner. The form asks which
   integration is requested and why it benefits joint customers.
3. Explain that JobScraper is a candidate-side job discovery and CRM product.
   Ask LinkedIn in writing whether they offer a licensed job-search feed for
   this use case. Job Posting and Apply Connect are primarily ATS/employer
   workflows and do not automatically permit reading LinkedIn's job catalog.
4. If approved, sign the API/data agreement and obtain the approval or contract
   reference, permitted endpoints, fields, retention rules, rate limits, and
   attribution requirements.
5. Create the LinkedIn development and production applications requested by
   the partner onboarding team.
6. Add the provisioned credentials to Railway only after a dedicated adapter
   has been implemented and certified.
7. In JobScraper, update the catalog entry with:
   - `access_method`: the approved API or licensed-feed method
   - `permission_reference`: LinkedIn's contract/approval reference
   - `verification_status`: `verified`
   - a source-specific `adapter_id`
   - `is_active`: `true`

Important: LinkedIn states that its Job Posting API is not currently accepting
new standalone partnerships and directs applicants toward Apply Connect.
LinkedIn also requires an API agreement and partner approval. Do not assume
approval includes a job-search feed.

## 2. Indeed

Partner application:
https://partners.indeed.com/

Partner documentation:
https://docs.indeed.com/

Authentication:
https://docs.indeed.com/authentication

Developer agreement:
https://docs.indeed.com/legal-terms/developer-agreement

Steps:

1. Apply to the Indeed partner program and describe JobScraper as a job-search
   publisher/automation platform.
2. Ask Indeed which approved integration applies. Their current documentation
   lists:
   - Job Sync API for ATS partners publishing jobs
   - Job Update API for agencies
   - Publisher JavaScript Plugin for publishers displaying Indeed jobs
3. Confirm whether JobScraper may index, rank, cache, and display listing
   metadata. Do not assume the posting APIs permit job-search aggregation.
4. Accept the Indeed Developer Agreement and product-specific API/plugin terms.
5. After approval, Indeed grants Partner Console access. Obtain the provisioned
   OAuth client ID and client secret, or the Publisher Plugin configuration.
6. Complete Indeed's written integration verification before production use.
7. Record the approval reference, approved domains, retention limits,
   attribution, and rate limits.
8. Implement the approved API/plugin integration. If Indeed authorizes only
   the front-end plugin, it must remain a separate embedded experience rather
   than being copied into JobScraper's database.

Indeed uses OAuth 2.0, but credentials are provisioned after partner approval;
they are not general-purpose public API keys.

## 3. Glassdoor

Partner contact:
https://help.glassdoor.com/s/ContactUs?language=en_US

API documentation:
https://www.glassdoor.com/developer/index.htm

Terms:
https://www.glassdoor.com/about/terms.htm

Steps:

1. Contact Glassdoor and request API partner access for JobScraper's exact
   candidate-side search and display use case.
2. Provide the legal entity, website, expected traffic, countries, intended
   fields, caching/retention plan, user flow, and security controls.
3. Ask which job, employer, salary, review, and interview-data API actions are
   licensed for the product.
4. Obtain written approval, partner ID (`t.p`), and partner key (`t.k`).
5. Confirm end-user IP/User-Agent forwarding, attribution, branding, rate
   limits, storage, and deletion requirements.
6. Implement a dedicated Glassdoor REST adapter and mandatory attribution.
7. Test real job-detail links, throttling, error handling, and data expiry.
8. Record the agreement reference and activate the catalog entry only after
   those tests pass.

Glassdoor's documentation says non-public APIs are available to API partners.
Partner ID/key access must therefore come from Glassdoor approval.

## Catalog Activation Checklist

For every restricted source, collect:

- signed agreement or written approval reference
- approved product/use case
- development and production credentials
- permitted endpoints and fields
- countries and customer types covered
- rate/concurrency limits
- caching and retention limits
- attribution and branding assets
- deletion and user-data requirements
- certification or launch approval
- technical and legal contacts

The JobScraper API rejects activation when permission is missing, when the
source still uses the generic page adapter, or when its verification status is
not approved.

After the API service is redeployed, startup synchronizes these records and
their onboarding fields into Supabase automatically. Platform admins can read
them through `GET /v1/admin/source-catalog`.
