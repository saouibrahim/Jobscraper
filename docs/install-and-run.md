# Install And Run JobScraper

## Required Local Tools

- Git
- Docker Desktop with Docker Compose v2
- Node.js 20 LTS or newer
- npm 10 or newer, or pnpm 9 if you prefer
- Python 3.12 or newer
- PowerShell

Recommended:

- VS Code or Cursor
- GitHub CLI
- `uv` for faster Python environments

## SaaS Accounts Needed Later

- Clerk or Auth0 for authentication
- Stripe for billing
- OpenAI or another AI provider for production AI features
- Sentry for error monitoring
- PostHog for product analytics
- AWS or GCP for production deployment

The initial commercial deployment can stay on Vercel and Railway. Kubernetes
is an optional later migration; see `docs/deployment/kubernetes.md` when
measured load justifies it.

## Run With Docker

From the repository root:

```powershell
cd A:\codeProjects\Jobscraper
```

Start infrastructure only:

```powershell
.\scripts\dev.ps1 infra
```

Build and run API, scraper, and AI services:

```powershell
.\scripts\dev.ps1 app
```

Build and run the web app:

```powershell
.\scripts\dev.ps1 web
```

Run everything:

```powershell
.\scripts\dev.ps1 all
```

Follow logs:

```powershell
.\scripts\dev.ps1 logs
```

Stop containers:

```powershell
.\scripts\dev.ps1 down
```

## Run Locally Without Docker

API:

```powershell
cd A:\codeProjects\Jobscraper\services\api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Scraper:

```powershell
cd A:\codeProjects\Jobscraper\services\scraper
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install -e ..\..\scrapling
uvicorn app.main:app --reload --port 8010
```

AI:

```powershell
cd A:\codeProjects\Jobscraper\services\ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8020
```

Web:

```powershell
cd A:\codeProjects\Jobscraper
npm install
npm --workspace apps/web run dev
```

## Local URLs

- Web: http://localhost:3000
- API docs: http://localhost:8000/docs
- Scraper docs: http://localhost:8010/docs
- AI docs: http://localhost:8020/docs
- RabbitMQ: http://localhost:15672
- MinIO: http://localhost:9001
- OpenSearch: http://localhost:9200
- Weaviate: http://localhost:8080

## Checks

```powershell
.\scripts\dev.ps1 check
npm run check
python scripts/check-python-tests.py
docker compose --profile app --profile web config
```

## Try Automatic Job Search Locally

Save Preferences first. Target locations are stored as either a whole supported
country (`France`) or one or more specific cities (`Paris, France`,
`Lyon, France`). The start endpoint reads those Preferences and automatically
matches the internal source catalog.

Start a progressive run:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:8000/v1/job-search/start `
  -ContentType "application/json" `
  -Body '{}'
```

Then poll the returned run ID:

```powershell
Invoke-RestMethod http://localhost:8000/v1/job-search/runs/YOUR_RUN_ID/listings
```

The web flow is the same: choose countries or cities in Preferences, open
Listings, and start scraping. The Listings page refreshes while results arrive.

The launch catalog supports France, the United Kingdom, and the United States.
It combines verified public ATS feeds with broad official or documented APIs:

- France: France Travail and Adzuna, plus public ATS career feeds.
- United Kingdom: Reed and Adzuna, plus public ATS career feeds.
- United States: USAJOBS and Adzuna, plus public ATS career feeds.

API-backed sources are included only when all required environment variables
are non-empty. Unsupported informational records never enter a customer run.
JobScraper normalizes French and English work-type terms, including `stage`,
`alternance`, `apprentissage`, `internship`, `apprenticeship`, `CDI`, and
`CDD`, so work-type preferences can filter results.

France Travail requests use the scraper service's shared Redis connection to
stay below the provider quota across all users and replicas. Configure the
`FRANCE_TRAVAIL_*` coordination variables shown in `.env.example` on the
Railway scraper service. Identical searches are cached briefly, while OAuth
tokens are reused until shortly before expiry.

If Redis is temporarily unavailable, the scraper falls back to
`FRANCE_TRAVAIL_LOCAL_FALLBACK_RATE_LIMIT_PER_SECOND=1` instead of failing a
user scrape. Keep Redis enabled before adding several scraper replicas; the
fallback is a continuity guard, not a replacement for distributed quota
coordination at scale.

The landing-page discovery demo reads current jobs from public ATS feeds and
opens the returned job-detail URL, not a company careers homepage. The
`/api/demo-jobs` route caches source responses for one hour. On Vercel,
`apps/web/vercel.json` also runs `/api/cron/demo-links` daily at 05:00 UTC and
checks current detail links. Add a strong random `CRON_SECRET` to the Vercel
Production environment so only Vercel Cron can invoke that route.

## Scraper Verification

Run the project checks:

```powershell
npm run check
npm run typecheck
npm run lint
```

The scraper unit suite validates public-feed parsing without launching a browser:

```powershell
$env:PYTHONPATH="services/scraper/app"
python -m unittest discover -s services/scraper/tests -v
```

Verify every currently configured executable source against its live public
feed:

```powershell
.\.venv\Scripts\python.exe scripts\verify-job-sources.py
```

The verifier loads the ignored root `.env`, skips integrations whose required
keys are absent, uses Scrapling for public ATS feeds, and fails when a source
does not return a real job-detail URL.

Dynamic company pages require Playwright Chromium. Set `INSTALL_PLAYWRIGHT_BROWSERS=true` when building the scraper image if you want the dynamic fallback enabled. Public ATS JSON feeds work with the static Scrapling fetcher and do not require a browser binary.

## Configure Sentry

Create separate Sentry projects for the web, API, AI, and scraper services.

Vercel web variables:

```env
NEXT_PUBLIC_SENTRY_DSN=https://YOUR_WEB_DSN
SENTRY_AUTH_TOKEN=YOUR_SECRET_SOURCE_MAP_TOKEN
SENTRY_ORG=YOUR_ORGANIZATION_SLUG
SENTRY_PROJECT=jobscraper-web
SENTRY_ENVIRONMENT=production
```

Each Railway service needs its own project DSN:

```env
SENTRY_DSN=https://YOUR_SERVICE_DSN
SENTRY_ENVIRONMENT=production
```

Set `SENTRY_TRACES_SAMPLE_RATE=0.1` for the API and AI services, and `0.05`
for the scraper. JobScraper does not enable Sentry logs, profiling, session
replay, default PII, request bodies, or local-variable capture. Sensitive CV
content, credentials, authorization headers, cookies, and provider query
parameters are filtered before transmission.

After adding or changing Vercel variables, redeploy the web project so the
browser SDK and source-map upload receive the build-time configuration.
Railway services must also be redeployed after their DSNs are added.

For local read-only inspection from Codex or another CLI tool, create a Sentry
auth token with only `org:read`, `project:read`, and `event:read`, then store
it on your Windows user account:

```powershell
[Environment]::SetEnvironmentVariable("SENTRY_AUTH_TOKEN","YOUR_TOKEN","User")
[Environment]::SetEnvironmentVariable("SENTRY_ORG","your-org-slug","User")
[Environment]::SetEnvironmentVariable("SENTRY_PROJECT","jobscraper-web","User")
[Environment]::SetEnvironmentVariable("SENTRY_ENVIRONMENT","production","User")
```

Restart Codex or the terminal after changing these variables. Never paste the
token into chat or commit it to git. Change `SENTRY_PROJECT` to
`jobscraper-api`, `jobscraper-ai`, or `jobscraper-scraper` when inspecting a
different service.

## Configure External AI Analysis

Production CV analysis should use the owner-managed AI provider settings in the app admin settings or the project root `.env` file. Users do not provide their own AI keys. Example OpenAI setup:

```env
AI_PROVIDER=openai
OPENAI_API_KEY=your_api_key
AI_MODEL=gpt-4o-mini
```

Then restart the app services:

```powershell
.\scripts\dev.ps1 app
```

The root `.env` file is ignored by git and should not be committed.

Public legal pages read the following frontend variables. Set them in Vercel
before commercial launch so the Legal Notice and Terms identify the real
operator:

```env
NEXT_PUBLIC_LEGAL_ENTITY_NAME=
NEXT_PUBLIC_LEGAL_ADDRESS=
NEXT_PUBLIC_LEGAL_REGISTRATION=
NEXT_PUBLIC_LEGAL_JURISDICTION=
NEXT_PUBLIC_HOSTING_PROVIDER=Vercel and Railway
```

Have a qualified lawyer review the final policies for the countries where the
service is sold. Generated policy text does not replace jurisdiction-specific
legal advice.

## Google Analytics

Create a GA4 property and web data stream, then add the Measurement ID to the
Vercel Production environment:

```env
NEXT_PUBLIC_GOOGLE_ANALYTICS_ID=G-XXXXXXXXXX
```

The frontend does not load Google Analytics until the visitor accepts analytics
in the custom consent banner.

## Rewarded Ads For Free Scraping

Create a rewarded web ad unit in Google Ad Manager and copy its complete ad unit
path. Add these variables to Vercel:

```env
NEXT_PUBLIC_REWARDED_ADS_ENABLED=true
NEXT_PUBLIC_REWARDED_ADS_LIVE=true
NEXT_PUBLIC_ADS_CONSENT_READY=true
NEXT_PUBLIC_GOOGLE_REWARDED_AD_UNIT_PATH=/YOUR_NETWORK_CODE/YOUR_REWARDED_AD_UNIT
```

Add these variables to the Railway API service:

```env
JOBSCRAPER_API_REWARDED_ADS_ENABLED=true
JOBSCRAPER_API_REWARDED_ADS_LIVE=true
JOBSCRAPER_API_REWARDED_ADS_ALLOW_NO_FILL=true
JOBSCRAPER_API_REWARDED_AD_CREDIT_TTL_MINUTES=10
JOBSCRAPER_API_FREE_REWARDED_SCRAPES_PER_DAY=3
JOBSCRAPER_API_REWARDED_AD_SERVER_SECRET=use-the-same-long-random-secret-as-vercel
JOBSCRAPER_API_REWARDED_AD_MINIMUM_SECONDS=8
```

Add the same secret to Vercel as a server-only variable, not a
`NEXT_PUBLIC_...` variable:

```env
REWARDED_AD_SERVER_SECRET=use-the-same-long-random-secret-as-railway
```

Before setting `NEXT_PUBLIC_ADS_CONSENT_READY=true`, configure and publish a
Google-certified CMP message in Google Ad Manager under Privacy & messaging.
This is required for relevant EEA, UK, and Swiss ad traffic. The GPT script used
by the rewarded button can display the published Google privacy message.

Keep both `NEXT_PUBLIC_REWARDED_ADS_LIVE` and
`JOBSCRAPER_API_REWARDED_ADS_LIVE` set to `false` until the ad unit, consent
flow, and production reward callback have been tested. The separate live switch
prevents an older `...ENABLED=true` deployment value from blocking Free scraping.

Enable the Vercel and Railway rewarded-ad flags only after the CMP message and
ad unit are approved and serving. A completed reward grants one short-lived,
single-use credit for all sources in that scrape click. When Google has no
inventory, the optional no-fill fallback allows one manual scrape per user
every 24 hours so the Free plan remains usable.

## Optional Official Source API Keys

Automatic catalog matching uses an API-backed entry only when all credentials
required by that entry are configured. Empty variables skip it entirely.

Add the same credentials to both the Railway `api` service and Railway
`scraper` service. The API uses them to decide whether an entry is executable;
the scraper uses them to retrieve jobs.

```env
FRANCE_TRAVAIL_CLIENT_ID=
FRANCE_TRAVAIL_CLIENT_SECRET=
USAJOBS_API_KEY=
USAJOBS_USER_AGENT=the-email-used-for-your-usajobs-api-request@example.com
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
REED_API_KEY=
JOOBLE_API_KEY=
```

Current key-backed sources:

| Source | Search market | Credentials |
| --- | --- | --- |
| France Travail | France | Developer application client ID and client secret |
| USAJOBS | United States federal jobs | API key and the email used as the `User-Agent` |
| Adzuna | France, United Kingdom, United States | App ID and app key |
| Reed | United Kingdom | Jobseeker API key |
| Jooble | Broad international coverage | REST API key |

Registration:

- France Travail API catalogue: https://www.data.gouv.fr/fr/organizations/france-travail/dataservices/
- USAJOBS developer portal: https://developer.usajobs.gov/
- Adzuna developer portal: https://developer.adzuna.com/
- Reed Jobseeker API: https://www.reed.co.uk/developers/jobseeker
- Jooble REST API: https://jooble.org/api/about

No API key is currently required for configured public company career pages or
public job-board pages. JobScraper does not mark an unsupported source as
selectable. New country-specific APIs should only be added after their access
terms, rate limits, and production reliability have been reviewed.

La Bonne Alternance is intentionally not an executable commercial source. Its
official documentation says the data API is free for non-profit use and
prohibits commercial resale or charging candidates for access. Do not add it
to paid JobScraper runs without a separate written commercial agreement.

## Interface Languages

The website and CRM use `next-intl`. Users can change the interface language
from either header without changing the country or city used for job search.
The selected locale is stored in the `jobscraper.locale` cookie.

The launch interface locales are English and French. Scraped job titles and
descriptions remain in the language published by the source.
