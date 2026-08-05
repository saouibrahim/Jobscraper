# JobScraper Production Launch Checklist

This is the external setup needed before JobScraper can be deployed for real users.

## Required Accounts

- Clerk: OAuth, user sessions, Google/GitHub sign-in.
- PostgreSQL: Supabase, Neon, AWS RDS, or Cloud SQL.
- Redis: Upstash, AWS ElastiCache, or GCP Memorystore.
- Object storage: AWS S3, Cloudflare R2, or MinIO-compatible storage.
- AI provider: OpenAI, DeepSeek, Mistral, Anthropic, or your own OpenAI-compatible endpoint.
- Stripe: subscription checkout, customer portal, and billing webhooks.
- Sentry: frontend/backend error monitoring.
- PostHog or Mixpanel: product analytics.

For the fastest commercial launch, use Railway for the web, API, AI, and scraper services, and Supabase for PostgreSQL. See `docs/deployment/railway.md`.

Vercel remains a valid frontend-only option. See `docs/deployment/vercel-supabase.md` if you decide to keep the web app on Vercel.

## Required Public Pages

The web app now includes:

- `/` landing page.
- `/pricing` pricing page.
- `/login` and `/signup`.
- `/terms`.
- `/privacy`.
- `/refund-policy`.
- `/contact`.
- `/onboarding-guide`.

## Minimum Production Environment

```env
ENVIRONMENT=production
APP_URL=https://your-domain.com
API_URL=https://api.your-domain.com
NEXT_PUBLIC_API_URL=https://api.your-domain.com
NEXT_PUBLIC_SUPPORT_EMAIL=support@your-domain.com

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/login
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/signup
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/workspace
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/workspace

JOBSCRAPER_API_AUTH_PROVIDER=clerk
JOBSCRAPER_API_AUTH_REQUIRED=true
JOBSCRAPER_API_CLERK_JWKS_URL=
JOBSCRAPER_API_CLERK_ISSUER=
JOBSCRAPER_API_CLERK_AUDIENCE=
JOBSCRAPER_API_PLATFORM_OWNER_EMAIL=ibrsaou@gmail.com
JOBSCRAPER_API_PLATFORM_ADMIN_EMAILS=you@your-domain.com
JOBSCRAPER_API_REWARDED_ADS_LIVE=false
JOBSCRAPER_API_CORS_ORIGINS=https://your-domain.com,https://api.your-domain.com,http://localhost:3000,http://localhost:3001

DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/jobscraper
JOBSCRAPER_API_STATE_DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/jobscraper
REDIS_URL=redis://USER:PASSWORD@HOST:6379/0

SCRAPER_URL=https://scraper.your-domain.com
JOBSCRAPER_API_SCRAPER_URL=https://scraper.your-domain.com
AI_URL=https://ai.your-domain.com
JOBSCRAPER_API_AI_URL=https://ai.your-domain.com

AI_PROVIDER=openai
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
MISTRAL_API_KEY=
DEEPSEEK_API_KEY=
CUSTOM_AI_API_KEY=
AI_MODEL=gpt-4o-mini
AI_CUSTOM_BASE_URL=
AI_RESUME_INPUT_CHAR_LIMIT=12000
AI_RESUME_MAX_OUTPUT_TOKENS=1200

S3_ENDPOINT_URL=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_BUCKET=
S3_REGION=
JOBSCRAPER_API_S3_ENDPOINT_URL=
JOBSCRAPER_API_S3_ACCESS_KEY_ID=
JOBSCRAPER_API_S3_SECRET_ACCESS_KEY=
JOBSCRAPER_API_S3_BUCKET=
JOBSCRAPER_API_S3_REGION=

DISCORD_SUPPORT_WEBHOOK_URL=
DISCORD_ERROR_WEBHOOK_URL=
JOBSCRAPER_API_DISCORD_ERROR_WEBHOOK_URL=

STRIPE_SECRET_KEY=
STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_STARTER_PRICE_ID=
STRIPE_GROWTH_PRICE_ID=
STRIPE_SCALE_PRICE_ID=
JOBSCRAPER_API_STRIPE_SECRET_KEY=
JOBSCRAPER_API_STRIPE_PUBLISHABLE_KEY=
JOBSCRAPER_API_STRIPE_WEBHOOK_SECRET=
JOBSCRAPER_API_STRIPE_STARTER_PRICE_ID=
JOBSCRAPER_API_STRIPE_GROWTH_PRICE_ID=
JOBSCRAPER_API_STRIPE_SCALE_PRICE_ID=
SENTRY_DSN=
POSTHOG_KEY=
```

Stripe Checkout is created by the Railway API at `POST /v1/billing/checkout`. Configure the Stripe webhook endpoint as:

```txt
https://YOUR_API_DOMAIN/v1/billing/stripe/webhook
```

Subscribe it to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`.

## Scraping Notes

JobScraper calls `services/scraper`, which wraps the local `scrapling` project. The scraper chooses:

- `Fetcher` for mostly static pages.
- `DynamicFetcher` for JavaScript-rendered pages.
- `StealthyFetcher` only for allowed, customer-authorized sources that require browser behavior.

The scraper extracts raw cards, normalizes jobs, and sends them back to the API for deduplication and storage.

Do not launch unrestricted LinkedIn or Glassdoor scraping. Treat those as restricted sources and use official APIs, partner feeds, user-authorized exports, or explicit customer authorization.

## Current Production Gap

The API now supports user/tenant separation, Stripe Checkout/webhook syncing, and a PostgreSQL-backed state store. The next hardening step is replacing the state snapshot store with fully normalized PostgreSQL repositories over the schema in `docs/architecture/database-schema.sql`.
