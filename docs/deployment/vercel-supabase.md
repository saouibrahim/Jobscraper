# Vercel + Supabase Deployment Guide

This setup uses:

- Vercel for the Next.js frontend in `apps/web`.
- Supabase for PostgreSQL and optional CV file storage.
- A separate service host for the FastAPI API, AI service, scraper service, and future workers.

Vercel is excellent for the web app, but the current API, AI, scraper, browser scraping, and queue workers should not all be forced into Vercel serverless functions. Keep them as separate services on Render, Railway, Fly.io, AWS, GCP, or a VPS.

## Recommended Production Shape

```txt
User
  -> Vercel Next.js web app
  -> FastAPI API service
  -> Supabase PostgreSQL
  -> Supabase Storage or S3/R2
  -> AI service
  -> Scraper service
  -> Queue workers later
```

## Supabase Setup

1. Create a Supabase project.
2. Copy the pooled database connection string.
3. Use the connection string for:

```env
DATABASE_URL=
JOBSCRAPER_API_STATE_DATABASE_URL=
```

Use the `postgresql+psycopg://` prefix in the app env. If Supabase gives:

```txt
postgresql://postgres.PROJECT:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres
```

set:

```env
DATABASE_URL=postgresql+psycopg://postgres.PROJECT:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres
JOBSCRAPER_API_STATE_DATABASE_URL=postgresql+psycopg://postgres.PROJECT:PASSWORD@aws-0-region.pooler.supabase.com:6543/postgres
```

4. In production, enable SSL. Supabase generally requires it. If needed, append:

```txt
?sslmode=require
```

5. Create a storage bucket for CVs when file storage is wired:

```env
JOBSCRAPER_API_S3_ENDPOINT_URL=https://PROJECT_REF.storage.supabase.co/storage/v1/s3
JOBSCRAPER_API_S3_ACCESS_KEY_ID=
JOBSCRAPER_API_S3_SECRET_ACCESS_KEY=
JOBSCRAPER_API_S3_BUCKET=jobscraper-cvs
JOBSCRAPER_API_S3_REGION=YOUR_SUPABASE_STORAGE_REGION
```

Supabase S3-compatible storage access keys are created from the Supabase dashboard.

Run `docs/deployment/supabase-mvp-setup.sql` in the Supabase SQL editor to create the MVP state table and private CV bucket.

## Vercel Setup

Import the GitHub repository into Vercel.

Configure:

```txt
Framework Preset: Next.js
Root Directory: apps/web
Build Command: npm run build
Install Command: npm install
Output Directory: .next
```

Set these Vercel environment variables:

```env
NEXT_PUBLIC_API_URL=https://api.your-domain.com
NEXT_PUBLIC_SUPPORT_EMAIL=support@your-domain.com
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/login
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/signup
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/workspace
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/workspace
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/workspace
NEXT_PUBLIC_REWARDED_ADS_ENABLED=false
NEXT_PUBLIC_REWARDED_ADS_LIVE=false
NEXT_PUBLIC_ADS_CONSENT_READY=false
```

Do not put backend-only secrets like `CLERK_SECRET_KEY`, `OPENAI_API_KEY`, or database passwords in the Vercel frontend project unless the backend also runs there. In this architecture, those secrets belong on the API/AI service host.

## Backend Service Host

Deploy these services outside Vercel:

- `services/api`
- `services/ai`
- `services/scraper`
- future queue worker/scheduler

Set backend env vars:

```env
ENVIRONMENT=production
APP_URL=https://your-domain.com
API_URL=https://api.your-domain.com

JOBSCRAPER_API_AUTH_PROVIDER=clerk
JOBSCRAPER_API_AUTH_REQUIRED=true
JOBSCRAPER_API_CLERK_JWKS_URL=
JOBSCRAPER_API_CLERK_ISSUER=
JOBSCRAPER_API_PLATFORM_OWNER_EMAIL=ibrsaou@gmail.com
JOBSCRAPER_API_PLATFORM_ADMIN_EMAILS=you@your-domain.com

DATABASE_URL=
JOBSCRAPER_API_STATE_DATABASE_URL=

JOBSCRAPER_API_AI_URL=https://ai.your-domain.com
JOBSCRAPER_API_SCRAPER_URL=https://scraper.your-domain.com

AI_PROVIDER=openai
OPENAI_API_KEY=
AI_MODEL=gpt-4o-mini
```

## Current Caveat

The API currently supports a PostgreSQL-backed state store. Before serious paid launch, replace the state snapshot with normalized PostgreSQL repositories using `docs/architecture/database-schema.sql`.
