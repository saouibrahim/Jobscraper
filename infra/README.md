# Infrastructure

Kubernetes manifests for the future backend deployment are in
`infra/kubernetes`. Start with `docs/deployment/kubernetes.md`. The current
Vercel and Railway setup remains the recommended launch configuration until
measured load justifies operating a cluster.

Planned production infrastructure:

- Terraform modules for network, Kubernetes, database, cache, queue, object storage, secrets, and observability.
- Kubernetes manifests or Helm charts for web, API, scraper workers, AI workers, and scheduled jobs.
- Prometheus, Grafana, OpenTelemetry Collector, and Sentry integration.
- Environment-specific values for `dev`, `staging`, and `production`.

The local development backing services are defined in [docker-compose.yml](A:/codeProjects/Jobscraper/docker-compose.yml).
