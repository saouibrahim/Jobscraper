-- JobScraper commercial SaaS schema draft.
-- Target: PostgreSQL 16+ with pgcrypto, citext, and optional pgvector.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE tenant_status AS ENUM ('active', 'trialing', 'past_due', 'suspended', 'deleted');
CREATE TYPE membership_status AS ENUM ('invited', 'active', 'disabled');
CREATE TYPE source_type AS ENUM ('linkedin', 'indeed', 'jobteaser', 'welcome_to_the_jungle', 'glassdoor', 'monster', 'greenhouse', 'lever', 'ashby', 'smartrecruiters', 'teamtailor', 'generic_career_page', 'company_career_page', 'france_travail', 'usajobs', 'adzuna', 'custom', 'api_feed', 'csv_import');
CREATE TYPE source_access_type AS ENUM ('public', 'official_api', 'customer_authorized', 'user_export', 'partner_feed', 'restricted');
CREATE TYPE source_availability_status AS ENUM ('available', 'requires_configuration', 'requires_api_config_or_available', 'restricted', 'unavailable');
CREATE TYPE scrape_run_status AS ENUM ('queued', 'running', 'succeeded', 'partial', 'failed', 'cancelled');
CREATE TYPE job_search_run_status AS ENUM ('queued', 'running', 'completed', 'completed_with_errors', 'failed', 'cancelled');
CREATE TYPE task_status AS ENUM ('queued', 'running', 'retrying', 'succeeded', 'failed', 'dead_lettered');
CREATE TYPE application_status AS ENUM ('tracked', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn', 'archived');
CREATE TYPE notification_status AS ENUM ('unread', 'read', 'archived');

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug citext UNIQUE NOT NULL,
  status tenant_status NOT NULL DEFAULT 'trialing',
  region text NOT NULL DEFAULT 'eu-west',
  data_retention_days integer NOT NULL DEFAULT 365,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_subject text UNIQUE NOT NULL,
  email citext UNIQUE NOT NULL,
  name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_system boolean NOT NULL DEFAULT false,
  permissions jsonb NOT NULL DEFAULT '[]',
  UNIQUE (tenant_id, name)
);

CREATE TABLE memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id uuid REFERENCES roles(id),
  status membership_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  monthly_price_cents integer NOT NULL,
  included_listings integer NOT NULL,
  included_browser_minutes integer NOT NULL,
  included_ai_credits integer NOT NULL,
  max_users integer,
  features jsonb NOT NULL DEFAULT '{}'
);

CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES plans(id),
  stripe_customer_id text,
  stripe_subscription_id text UNIQUE,
  status text NOT NULL,
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE usage_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  listings_ingested integer NOT NULL DEFAULT 0,
  scrape_tasks integer NOT NULL DEFAULT 0,
  browser_minutes numeric(12, 3) NOT NULL DEFAULT 0,
  ai_credits integer NOT NULL DEFAULT 0,
  api_requests integer NOT NULL DEFAULT 0,
  storage_bytes bigint NOT NULL DEFAULT 0,
  UNIQUE (tenant_id, period_start)
);

CREATE TABLE source_catalog (
  id text PRIMARY KEY,
  name text NOT NULL,
  adapter_id text NOT NULL,
  type source_type NOT NULL,
  base_url text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  priority integer NOT NULL DEFAULT 100,
  cadence_minutes integer NOT NULL DEFAULT 180,
  location_tags text[] NOT NULL DEFAULT '{}',
  required_env text[] NOT NULL DEFAULT '{}',
  access_method text NOT NULL DEFAULT 'public_feed',
  verification_status text NOT NULL DEFAULT 'verified',
  permission_required boolean NOT NULL DEFAULT false,
  permission_reference text,
  authorization_url text,
  documentation_url text,
  terms_url text,
  setup_steps text[] NOT NULL DEFAULT '{}',
  policy jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Internal tenant execution records materialized automatically from the
-- global catalog. They are not customer-managed saved-source choices.
CREATE TABLE job_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  type source_type NOT NULL,
  access_type source_access_type NOT NULL DEFAULT 'public',
  availability_status source_availability_status NOT NULL DEFAULT 'available',
  country text,
  city text,
  region text,
  base_url text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}',
  secrets_ref text,
  enabled boolean NOT NULL DEFAULT true,
  schedule_cron text,
  rate_limit_per_hour integer NOT NULL DEFAULT 60,
  requires_admin_ack boolean NOT NULL DEFAULT false,
  policy_notes text,
  last_policy_reviewed_at timestamptz,
  robots_checked_at timestamptz,
  terms_checked_at timestamptz,
  last_checked_at timestamptz,
  last_error text,
  rate_limit_state jsonb NOT NULL DEFAULT '{}',
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE scrape_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES job_sources(id) ON DELETE CASCADE,
  status scrape_run_status NOT NULL DEFAULT 'queued',
  started_at timestamptz,
  finished_at timestamptz,
  requested_by uuid REFERENCES users(id),
  stats jsonb NOT NULL DEFAULT '{}',
  error_summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE job_search_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  country text NOT NULL,
  city text,
  region text,
  keywords_json jsonb NOT NULL DEFAULT '[]',
  selected_sources_json jsonb NOT NULL DEFAULT '[]',
  status job_search_run_status NOT NULL DEFAULT 'queued',
  current_source text,
  jobs_found integer NOT NULL DEFAULT 0,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE job_search_run_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_search_run_id uuid NOT NULL REFERENCES job_search_runs(id) ON DELETE CASCADE,
  job_id uuid NOT NULL,
  source_id uuid REFERENCES job_sources(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'found',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, job_search_run_id, job_id)
);

CREATE TABLE scrape_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES scrape_runs(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES job_sources(id) ON DELETE CASCADE,
  status task_status NOT NULL DEFAULT 'queued',
  adapter_version text NOT NULL,
  url text NOT NULL,
  priority integer NOT NULL DEFAULT 100,
  attempt integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  locked_by text,
  locked_at timestamptz,
  error_code text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE raw_job_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES job_sources(id) ON DELETE CASCADE,
  run_id uuid REFERENCES scrape_runs(id) ON DELETE SET NULL,
  source_native_id text,
  source_url text NOT NULL,
  raw_payload jsonb NOT NULL,
  content_hash text NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, source_id, content_hash)
);

CREATE TABLE job_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  canonical_url text,
  title text NOT NULL,
  company text,
  location text,
  remote_policy text,
  employment_type text,
  seniority text,
  salary_min integer,
  salary_max integer,
  salary_currency text,
  description text,
  language text,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  search_document tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(company, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'C')
  ) STORED
);

ALTER TABLE job_search_run_items
  ADD CONSTRAINT fk_job_search_run_items_job
  FOREIGN KEY (job_id) REFERENCES job_listings(id) ON DELETE CASCADE;

CREATE TABLE job_listing_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  raw_listing_id uuid REFERENCES raw_job_listings(id) ON DELETE SET NULL,
  source_id uuid NOT NULL REFERENCES job_sources(id) ON DELETE CASCADE,
  source_url text NOT NULL,
  source_native_id text,
  duplicate_confidence numeric(5, 4) NOT NULL DEFAULT 1,
  seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, source_id, source_url)
);

CREATE TABLE job_fingerprints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  fingerprint_type text NOT NULL,
  fingerprint_value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, fingerprint_type, fingerprint_value)
);

CREATE TABLE saved_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  filters jsonb NOT NULL,
  alert_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id, job_id)
);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name)
);

CREATE TABLE job_tags (
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (tenant_id, job_id, tag_id)
);

CREATE TABLE pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  position integer NOT NULL,
  is_terminal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, position)
);

CREATE TABLE applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_id uuid REFERENCES job_listings(id) ON DELETE SET NULL,
  owner_id uuid REFERENCES users(id),
  stage_id uuid REFERENCES pipeline_stages(id),
  status application_status NOT NULL DEFAULT 'tracked',
  company text,
  title text,
  source_url text,
  applied_at timestamptz,
  next_action_at timestamptz,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  application_id uuid REFERENCES applications(id) ON DELETE CASCADE,
  job_id uuid REFERENCES job_listings(id) ON DELETE CASCADE,
  author_id uuid REFERENCES users(id),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  object_key text NOT NULL,
  mime_type text NOT NULL,
  parsed_text text,
  parsed_entities jsonb NOT NULL DEFAULT '{}',
  embedding_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cover_letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id uuid REFERENCES applications(id) ON DELETE CASCADE,
  resume_id uuid REFERENCES resumes(id) ON DELETE SET NULL,
  title text NOT NULL,
  body text NOT NULL,
  generation_metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ai_job_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  resume_id uuid REFERENCES resumes(id) ON DELETE SET NULL,
  score numeric(5, 4) NOT NULL,
  reasons jsonb NOT NULL DEFAULT '[]',
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, job_id, resume_id, model)
);

CREATE TABLE job_compatibility_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  resume_id uuid REFERENCES resumes(id) ON DELETE SET NULL,
  score numeric(5, 4) NOT NULL,
  explanation_json jsonb NOT NULL DEFAULT '[]',
  matched_skills_json jsonb NOT NULL DEFAULT '[]',
  missing_skills_json jsonb NOT NULL DEFAULT '[]',
  scorer text NOT NULL DEFAULT 'deterministic_v1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id, job_id, resume_id, scorer)
);

CREATE TABLE integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  account_label text,
  scopes jsonb NOT NULL DEFAULT '[]',
  token_ref text,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  status notification_status NOT NULL DEFAULT 'unread',
  type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  url text NOT NULL,
  secret_ref text NOT NULL,
  events jsonb NOT NULL DEFAULT '[]',
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  scopes jsonb NOT NULL DEFAULT '[]',
  last_used_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  ip_address inet,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_memberships_tenant ON memberships(tenant_id);
CREATE INDEX idx_source_catalog_enabled_priority ON source_catalog(enabled, priority, name);
CREATE INDEX idx_sources_tenant_type ON job_sources(tenant_id, type);
CREATE INDEX idx_scrape_runs_source_status ON scrape_runs(source_id, status, created_at DESC);
CREATE INDEX idx_job_search_runs_tenant_status ON job_search_runs(tenant_id, status, created_at DESC);
CREATE INDEX idx_job_search_run_items_run ON job_search_run_items(job_search_run_id, created_at DESC);
CREATE INDEX idx_scrape_tasks_queue ON scrape_tasks(status, priority, next_attempt_at);
CREATE INDEX idx_raw_listings_source ON raw_job_listings(tenant_id, source_id, fetched_at DESC);
CREATE INDEX idx_jobs_tenant_active_seen ON job_listings(tenant_id, active, last_seen_at DESC);
CREATE INDEX idx_jobs_search ON job_listings USING gin(search_document);
CREATE INDEX idx_job_sources_job ON job_listing_sources(job_id);
CREATE INDEX idx_applications_stage_position ON applications(tenant_id, stage_id, position);
CREATE INDEX idx_notes_application ON notes(application_id, created_at DESC);
CREATE INDEX idx_audit_logs_tenant_created ON audit_logs(tenant_id, created_at DESC);
