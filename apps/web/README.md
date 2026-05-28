# JobScraper Web App

Next.js App Router MVP for the JobScraper SaaS frontend.

## Stack

- Next.js
- TypeScript
- Tailwind CSS
- lucide-react

## Run Locally

```powershell
npm install
npm --workspace apps/web run dev
```

Set `NEXT_PUBLIC_API_URL` to point at the FastAPI service when backend dashboard endpoints are available:

```powershell
$env:NEXT_PUBLIC_API_URL="http://localhost:8000"
npm --workspace apps/web run dev
```

Without a reachable `GET /dashboard` endpoint, the app renders the built-in mock dataset and shows a mock fallback status in the header.
