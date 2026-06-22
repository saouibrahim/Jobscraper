# Kubernetes deployment

Kubernetes is an optional future deployment target for the JobScraper API,
scraper, and AI services. The Next.js website can remain on Vercel. Do not
migrate from Railway only because a user-count milestone was reached; migrate
when measured traffic, queue depth, reliability, or cost justifies the added
operational work.

## What the manifests provide

- Two replicas for each backend service.
- Readiness and liveness probes.
- CPU-based horizontal pod autoscaling.
- Rolling deployments with zero planned API downtime.
- Pod disruption budgets.
- Non-root containers with restricted Linux capabilities.
- Internal services for API-to-scraper and API-to-AI communication.
- A production ingress template for the public API.

Production PostgreSQL, Redis, RabbitMQ, object storage, and vector/search
systems should be managed services. Do not run important production databases
as single Kubernetes pods.

## Prerequisites

Install:

```powershell
kubectl version --client
docker version
```

Create a managed cluster through a provider such as GKE, EKS, or DigitalOcean
Kubernetes. Configure `kubectl` with the command supplied by that provider:

```powershell
kubectl config current-context
kubectl get nodes
```

The cluster also needs:

- Metrics Server for the Horizontal Pod Autoscalers.
- An NGINX ingress controller, or an ingress file adapted to your provider.
- cert-manager if you keep the included Let's Encrypt annotation.
- A container registry such as GitHub Container Registry.

## Build and publish images

Replace `YOUR_GITHUB_ORG` in
`infra/kubernetes/overlays/production/kustomization.yaml`, then build and push
the three backend images:

```powershell
docker build -f services/api/Dockerfile -t ghcr.io/YOUR_GITHUB_ORG/jobscraper-api:VERSION .
docker build -f services/scraper/Dockerfile -t ghcr.io/YOUR_GITHUB_ORG/jobscraper-scraper:VERSION .
docker build -f services/ai/Dockerfile -t ghcr.io/YOUR_GITHUB_ORG/jobscraper-ai:VERSION .

docker push ghcr.io/YOUR_GITHUB_ORG/jobscraper-api:VERSION
docker push ghcr.io/YOUR_GITHUB_ORG/jobscraper-scraper:VERSION
docker push ghcr.io/YOUR_GITHUB_ORG/jobscraper-ai:VERSION
```

Use the same immutable `VERSION` tag in the production kustomization file.

## Add secrets

Never commit a real Kubernetes Secret. Create the namespace, then create the
secret from your production values:

```powershell
kubectl apply -f infra/kubernetes/base/namespace.yaml

kubectl -n jobscraper create secret generic jobscraper-secrets `
  --from-literal=JOBSCRAPER_API_STATE_DATABASE_URL="YOUR_SUPABASE_URL" `
  --from-literal=DATABASE_URL="YOUR_SUPABASE_URL" `
  --from-literal=REDIS_URL="YOUR_MANAGED_REDIS_URL" `
  --from-literal=RABBITMQ_URL="YOUR_MANAGED_RABBITMQ_URL" `
  --from-literal=CELERY_BROKER_URL="YOUR_MANAGED_RABBITMQ_URL" `
  --from-literal=CELERY_RESULT_BACKEND="YOUR_MANAGED_REDIS_RESULT_URL" `
  --from-literal=JOBSCRAPER_API_CLERK_JWKS_URL="YOUR_CLERK_JWKS_URL" `
  --from-literal=JOBSCRAPER_API_CLERK_ISSUER="YOUR_CLERK_ISSUER" `
  --from-literal=FRANCE_TRAVAIL_CLIENT_ID="YOUR_CLIENT_ID" `
  --from-literal=FRANCE_TRAVAIL_CLIENT_SECRET="YOUR_CLIENT_SECRET" `
  --from-literal=SENTRY_DSN_API="YOUR_API_SENTRY_DSN" `
  --from-literal=SENTRY_DSN_AI="YOUR_AI_SENTRY_DSN" `
  --from-literal=SENTRY_DSN_SCRAPER="YOUR_SCRAPER_SENTRY_DSN" `
  --from-literal=OPENAI_API_KEY="YOUR_KEY"
```

Add the other configured provider keys using `kubectl edit secret` or,
preferably, a cloud secret manager with External Secrets Operator.

## Deploy

Change `api.jobscraper.example` in the ingress to your real API hostname, then:

```powershell
kubectl apply -k infra/kubernetes/overlays/production
kubectl -n jobscraper get deployments,pods,services,hpa
kubectl -n jobscraper rollout status deployment/api
kubectl -n jobscraper rollout status deployment/scraper
kubectl -n jobscraper rollout status deployment/ai
```

Point the API hostname DNS record at the ingress load balancer. Set
`NEXT_PUBLIC_API_URL` in Vercel to that HTTPS hostname and redeploy the web
project.

## Everyday commands

```powershell
kubectl -n jobscraper get pods
kubectl -n jobscraper logs deployment/api --tail=200
kubectl -n jobscraper logs deployment/scraper --tail=200
kubectl -n jobscraper describe hpa scraper
kubectl -n jobscraper rollout restart deployment/api
kubectl -n jobscraper rollout undo deployment/api
```

## Scaling beyond the initial manifests

The HPA can add web-service replicas, but a 10,000-100,000-user system also
needs queue-based scrape execution, queue-depth autoscaling, idempotent jobs,
managed Redis/RabbitMQ, database connection pooling, and provider-level quota
coordination. The France Travail coordinator already shares its rate limit and
caches through Redis. Before a Kubernetes migration, move the remaining
long-running scrape work out of FastAPI request processes and into Celery
workers, then scale those workers from queue depth with KEDA.
