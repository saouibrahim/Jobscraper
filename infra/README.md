# Infrastructure

Planned production infrastructure:

- Terraform modules for network, Kubernetes, database, cache, queue, object storage, secrets, and observability.
- Kubernetes manifests or Helm charts for web, API, scraper workers, AI workers, and scheduled jobs.
- Prometheus, Grafana, OpenTelemetry Collector, and Sentry integration.
- Environment-specific values for `dev`, `staging`, and `production`.

The local development backing services are defined in [docker-compose.yml](A:/codeProjects/Jobscraper/docker-compose.yml).
