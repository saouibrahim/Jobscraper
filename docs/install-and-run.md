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
docker compose --profile app --profile web config
```

## Enable External AI Analysis

The AI service works without a key by using a deterministic local fallback. To use an external OpenAI API key, edit the project root `.env` file:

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
