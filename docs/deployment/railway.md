# Railway Deployment Guide

This is the recommended launch setup for the first commercial version of JobScraper.

Use Railway for the deployable services:

- `jobscraper-web`: Next.js marketing site and app dashboard.
- `jobscraper-api`: FastAPI core API.
- `jobscraper-ai`: AI provider gateway for CV analysis and scoring.
- `jobscraper-scraper`: Scrapling-powered scraping service.

Keep Supabase as the PostgreSQL database for now if you already created it. Moving the database into Railway is optional later; keeping Supabase avoids extra migration work during the two-week launch window.

## Service Setup

Create one Railway project, then create four services from the same GitHub repo.

For every service:

```txt
Source: GitHub repo
Root Directory: /
```

Then set each service's config file path:

```txt
jobscraper-web      /apps/web/railway.json
jobscraper-api      /services/api/railway.json
jobscraper-ai       /services/ai/railway.json
jobscraper-scraper  /services/scraper/railway.json
```

Do not set the root directory to `services/api` or `services/scraper`. The Dockerfiles build from the repository root, and the scraper service needs access to the local `scrapling` folder.

After the first deploy, generate public domains for all four services in Railway.

## Web Service Variables

Set these on `jobscraper-web`:

```env
NODE_ENV=production
NEXT_PUBLIC_API_URL=https://YOUR_API_DOMAIN.up.railway.app
NEXT_PUBLIC_SUPPORT_EMAIL=support@your-domain.com
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_or_test_...
DISCORD_SUPPORT_WEBHOOK_URL=https://discord.com/api/webhooks/...
DISCORD_ERROR_WEBHOOK_URL=https://discord.com/api/webhooks/...

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_or_test_...
CLERK_SECRET_KEY=sk_live_or_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/login
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/signup
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/workspace
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/workspace
```

## API Service Variables

Set these on `jobscraper-api`:

```env
JOBSCRAPER_API_ENVIRONMENT=production
JOBSCRAPER_API_AUTH_PROVIDER=clerk
JOBSCRAPER_API_AUTH_REQUIRED=true

JOBSCRAPER_API_CLERK_JWKS_URL=https://YOUR_CLERK_DOMAIN/.well-known/jwks.json
JOBSCRAPER_API_CLERK_ISSUER=https://YOUR_CLERK_DOMAIN
JOBSCRAPER_API_CLERK_AUDIENCE=
JOBSCRAPER_API_PLATFORM_OWNER_EMAIL=ibrsaou@gmail.com
JOBSCRAPER_API_PLATFORM_ADMIN_EMAILS=you@your-domain.com
JOBSCRAPER_API_REWARDED_ADS_ENABLED=false
JOBSCRAPER_API_REWARDED_ADS_LIVE=false
JOBSCRAPER_API_REWARDED_ADS_ALLOW_NO_FILL=true
JOBSCRAPER_API_REWARDED_AD_CREDIT_TTL_MINUTES=10
JOBSCRAPER_API_FREE_REWARDED_SCRAPES_PER_DAY=3
JOBSCRAPER_API_REWARDED_AD_SERVER_SECRET=use-the-same-long-random-secret-as-vercel
JOBSCRAPER_API_REWARDED_AD_MINIMUM_SECONDS=8

JOBSCRAPER_API_CORS_ORIGINS=https://YOUR_WEB_DOMAIN.up.railway.app,https://your-domain.com,http://localhost:3000,http://localhost:3001
JOBSCRAPER_API_DISCORD_ERROR_WEBHOOK_URL=https://discord.com/api/webhooks/...

DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:PORT/postgres?sslmode=require
JOBSCRAPER_API_STATE_DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:PORT/postgres?sslmode=require

JOBSCRAPER_API_AI_URL=https://YOUR_AI_DOMAIN.up.railway.app
JOBSCRAPER_API_SCRAPER_URL=https://YOUR_SCRAPER_DOMAIN.up.railway.app

JOBSCRAPER_API_S3_ENDPOINT_URL=https://YOUR_SUPABASE_PROJECT_REF.storage.supabase.co/storage/v1/s3
JOBSCRAPER_API_S3_ACCESS_KEY_ID=YOUR_SUPABASE_STORAGE_ACCESS_KEY_ID
JOBSCRAPER_API_S3_SECRET_ACCESS_KEY=YOUR_SUPABASE_STORAGE_SECRET_ACCESS_KEY
JOBSCRAPER_API_S3_BUCKET=jobscraper-cvs
JOBSCRAPER_API_S3_REGION=eu-west-1

JOBSCRAPER_API_STRIPE_SECRET_KEY=sk_live_or_test_...
JOBSCRAPER_API_STRIPE_PUBLISHABLE_KEY=pk_live_or_test_...
JOBSCRAPER_API_STRIPE_WEBHOOK_SECRET=whsec_...
JOBSCRAPER_API_STRIPE_STARTER_PRICE_ID=price_...
JOBSCRAPER_API_STRIPE_GROWTH_PRICE_ID=price_...
JOBSCRAPER_API_STRIPE_SCALE_PRICE_ID=price_...

FRANCE_TRAVAIL_CLIENT_ID=
FRANCE_TRAVAIL_CLIENT_SECRET=
USAJOBS_API_KEY=
USAJOBS_USER_AGENT=
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
JOOBLE_API_KEY=
```

If you deploy the web app on Vercel, set the same rewarded-ad secret there as
a server-only `REWARDED_AD_SERVER_SECRET` variable. Do not expose it with a
`NEXT_PUBLIC_` prefix.

For Supabase, use the pooled connection string and replace `postgresql://` with `postgresql+psycopg://`.

Run `docs/deployment/supabase-mvp-setup.sql` in the Supabase SQL editor before your first production test.

In Stripe, create three recurring subscription prices that match the public plans:

- Starter -> `JOBSCRAPER_API_STRIPE_STARTER_PRICE_ID`
- Pro -> `JOBSCRAPER_API_STRIPE_GROWTH_PRICE_ID`
- Team -> `JOBSCRAPER_API_STRIPE_SCALE_PRICE_ID`

Add a Stripe webhook endpoint:

```txt
https://YOUR_API_DOMAIN.up.railway.app/v1/billing/stripe/webhook
```

Subscribe it to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`, then paste the `whsec_...` signing secret into `JOBSCRAPER_API_STRIPE_WEBHOOK_SECRET`.

For Discord support tickets, create a private Discord channel, create an incoming webhook for that channel, and paste the webhook URL into `DISCORD_SUPPORT_WEBHOOK_URL` and `DISCORD_ERROR_WEBHOOK_URL` on the web service. Put the same or a separate webhook URL in `JOBSCRAPER_API_DISCORD_ERROR_WEBHOOK_URL` on the API service for server-side billing and AI error reports.

## AI Service Variables

Set these on `jobscraper-ai`:

```env
ENVIRONMENT=production
AI_PROVIDER=openai
AI_MODEL=gpt-4o-mini
OPENAI_API_KEY=sk-...

ANTHROPIC_API_KEY=
MISTRAL_API_KEY=
DEEPSEEK_API_KEY=
CUSTOM_AI_API_KEY=
AI_CUSTOM_BASE_URL=
ANTHROPIC_API_VERSION=2023-06-01
AI_RESUME_INPUT_CHAR_LIMIT=12000
AI_RESUME_MAX_OUTPUT_TOKENS=1200
```

For lower AI costs during launch, start with `gpt-4o-mini` or DeepSeek. Keep the provider switch owner-only in the app settings.

## Scraper Service Variables

Keep the scraper connected to the same production Redis service used by the
other backend services. France Travail coordination is shared through Redis,
so multiple scraper replicas remain inside the provider's 10 calls/second
allowance:

```env
FRANCE_TRAVAIL_RATE_LIMIT_PER_SECOND=8
FRANCE_TRAVAIL_CACHE_TTL_SECONDS=120
FRANCE_TRAVAIL_TOKEN_SAFETY_SECONDS=60
FRANCE_TRAVAIL_MAX_RETRIES=3
FRANCE_TRAVAIL_REQUIRE_REDIS=true
FRANCE_TRAVAIL_LOCAL_FALLBACK_RATE_LIMIT_PER_SECOND=1
```

The API credentials and these coordination values belong on the Railway
scraper service. Keeping copies on the API service is harmless, but the
scraper is the service that makes the outbound France Travail requests.
Redis remains recommended before scaling to several scraper replicas. If Redis
is temporarily unavailable, the scraper uses the local fallback rate above
instead of failing France Travail searches outright.

## Sentry

Use a separate Sentry project and DSN for each Railway service:

```env
SENTRY_DSN=https://YOUR_SERVICE_DSN
SENTRY_ENVIRONMENT=production
```

Recommended trace sampling:

```text
API:     SENTRY_TRACES_SAMPLE_RATE=0.1
AI:      SENTRY_TRACES_SAMPLE_RATE=0.1
Scraper: SENTRY_TRACES_SAMPLE_RATE=0.05
```

Error events are not sampled. JobScraper disables default PII collection,
request bodies, local variables, Sentry logs, and profiling. It also filters
CV content, authorization data, cookies, provider credentials, API keys, and
sensitive URL query parameters before sending an event.

Set these on `jobscraper-scraper`:

```env
ENVIRONMENT=production
FRANCE_TRAVAIL_CLIENT_ID=
FRANCE_TRAVAIL_CLIENT_SECRET=
USAJOBS_API_KEY=
USAJOBS_USER_AGENT=
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
JOOBLE_API_KEY=
```

Use the same official-source credentials on the API and scraper services. The
API uses them to enable source selection, while the scraper uses them for the
actual request.

The scraper service uses the pinned `scrapling[fetchers]` Python package. The API sends source URLs and selectors to `jobscraper-scraper`, the scraper uses Scrapling fetchers to extract job cards, and the API normalizes and deduplicates the returned listings.

## Clerk Setup

In Clerk:

1. Enable Email, Google OAuth, and GitHub OAuth.
2. Add the Railway web domain to allowed origins.
3. Add these redirect URLs:

```txt
https://YOUR_WEB_DOMAIN.up.railway.app/login
https://YOUR_WEB_DOMAIN.up.railway.app/signup
https://YOUR_WEB_DOMAIN.up.railway.app/workspace
```

4. Copy the JWKS URL and issuer into the API service variables.

## Cost Control

Before opening the app publicly:

1. Add a Railway usage hard limit.
2. Keep AI and scraper services at one replica.
3. Start scraping every 3 hours for paid users only.
4. Avoid browser automation until a source really needs it.
5. Keep LinkedIn and Glassdoor disabled unless using official/user-authorized access.

## Two-Week Launch Priorities

Week 1:

- Deploy all four Railway services.
- Connect Clerk and Supabase.
- Confirm CV upload, AI analysis, source selection, scrape run, listings, and application tracking.
- Add Stripe Checkout and subscription-gated monitoring cadence.

Week 2:

- Replace demo/local-only copy with production onboarding text.
- Add Sentry and PostHog.
- Add support email delivery.
- Add legal review for Terms, Privacy, Refund Policy, and scraping compliance.
- Run closed beta with 5 to 10 real users.
- Tune scraping sources for the first target country.

## Launch Blockers To Clear

- CV file storage still needs Supabase Storage or S3/R2.
- The current PostgreSQL persistence is a state snapshot store; normalized production tables should replace it before heavy usage.
- Queue workers and scheduled scraping still need to be added for serious scale.
