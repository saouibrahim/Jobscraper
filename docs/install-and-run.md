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

## Try Source Discovery Locally

With the API and scraper running, discover location-aware public sources:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:8000/v1/job-search/discover-sources `
  -ContentType "application/json" `
  -Body '{"country":"France","city":"Paris","keywords":["data scientist","machine learning engineer"],"remote_allowed":true}'
```

Start a progressive run:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:8000/v1/job-search/start `
  -ContentType "application/json" `
  -Body '{"country":"France","city":"Paris","keywords":["data scientist"],"selected_sources":["greenhouse","lever"],"remote_allowed":true}'
```

Then poll the returned run ID:

```powershell
Invoke-RestMethod http://localhost:8000/v1/job-search/runs/YOUR_RUN_ID/listings
```

The web flow is the same: go to Sources, enter location and keywords, find sources, select choices, and start scraping. The app redirects to Listings and refreshes while results arrive.

The default selectable ATS examples are live public feeds for Greenhouse, 360Learning on Lever, Ashby, and SmartRecruiters. Future adapter stubs are shown as unavailable and cannot be selected.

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

Dynamic company pages require Playwright Chromium. Set `INSTALL_PLAYWRIGHT_BROWSERS=true` when building the scraper image if you want the dynamic fallback enabled. Public ATS JSON feeds work with the static Scrapling fetcher and do not require a browser binary.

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

Discovery shows official APIs even when keys are missing, but marks them as needing configuration. Add these only when you want those sources enabled:

```env
FRANCE_TRAVAIL_CLIENT_ID=
FRANCE_TRAVAIL_CLIENT_SECRET=
USAJOBS_API_KEY=
USAJOBS_USER_AGENT=
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
```
