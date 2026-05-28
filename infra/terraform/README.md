# Terraform

Expected module layout:

```text
infra/terraform/
  environments/
    dev/
    staging/
    production/
  modules/
    network/
    kubernetes/
    postgres/
    redis/
    queue/
    opensearch/
    object-storage/
    observability/
```

Keep production secrets in the cloud secret manager, not in Terraform state when possible.
