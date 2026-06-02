# JobScraper Web App

Next.js App Router frontend for the JobScraper SaaS platform.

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

Set `NEXT_PUBLIC_API_URL` to point at the FastAPI service:

```powershell
$env:NEXT_PUBLIC_API_URL="http://localhost:8000"
npm --workspace apps/web run dev
```

Without a reachable API, app screens render empty live-state views and show a connection issue notice.
