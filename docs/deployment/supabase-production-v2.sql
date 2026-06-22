-- JobScraper production persistence and operations migration.
-- Safe to run repeatedly. Existing app_state data is preserved.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.repository_entities (
  collection text NOT NULL,
  entity_id text NOT NULL,
  tenant_id text,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_repository_entities_tenant_collection
  ON public.repository_entities (tenant_id, collection);

CREATE INDEX IF NOT EXISTS idx_repository_entities_updated_at
  ON public.repository_entities (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.product_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text UNIQUE,
  event_name text NOT NULL,
  user_id text,
  tenant_id text,
  source text NOT NULL DEFAULT 'api',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.product_events
  ADD COLUMN IF NOT EXISTS event_key text UNIQUE;

CREATE INDEX IF NOT EXISTS idx_product_events_name_time
  ON public.product_events (event_name, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_events_tenant_time
  ON public.product_events (tenant_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text,
  tenant_id text,
  provider text NOT NULL,
  model text,
  operation text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  estimated_cost_eur numeric(12, 6) NOT NULL DEFAULT 0,
  succeeded boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_events_time
  ON public.ai_usage_events (occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_events_tenant_time
  ON public.ai_usage_events (tenant_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS public.email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  template text NOT NULL,
  recipient_email text NOT NULL,
  recipient_name text,
  user_id text,
  tenant_id text,
  locale text NOT NULL DEFAULT 'en',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  provider_message_id text,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_outbox_due
  ON public.email_outbox (status, scheduled_at)
  WHERE status IN ('pending', 'failed');

CREATE TABLE IF NOT EXISTS public.email_preferences (
  user_id text PRIMARY KEY,
  tenant_id text NOT NULL,
  product_email_enabled boolean NOT NULL DEFAULT true,
  job_alert_email_enabled boolean NOT NULL DEFAULT true,
  marketing_email_enabled boolean NOT NULL DEFAULT false,
  unsubscribed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Import every collection from the legacy snapshot without deleting it.
DO $$
DECLARE
  collection_name text;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.app_state
    WHERE key = 'repository'
  ) THEN
    FOREACH collection_name IN ARRAY ARRAY[
      'tenants',
      'sources',
      'scrape_runs',
      'job_search_runs',
      'job_search_run_items',
      'jobs',
      'bookmarks',
      'saved_searches',
      'applications',
      'resumes',
      'rewarded_ad_sessions',
      'profiles',
      'preferences_by_user'
    ]
    LOOP
      INSERT INTO public.repository_entities (
        collection,
        entity_id,
        tenant_id,
        payload,
        updated_at
      )
      SELECT
        collection_name,
        entry.key,
        COALESCE(
          entry.value->>'tenant_id',
          CASE
            WHEN collection_name = 'preferences_by_user'
              THEN entry.value->>'tenant_id'
            ELSE NULL
          END
        ),
        entry.value,
        now()
      FROM public.app_state state
      CROSS JOIN LATERAL jsonb_each(
        COALESCE(state.payload->collection_name, '{}'::jsonb)
      ) entry
      WHERE state.key = 'repository'
      ON CONFLICT (collection, entity_id) DO NOTHING;
    END LOOP;
  END IF;
END $$;

ALTER TABLE public.repository_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.repository_entities FROM anon, authenticated;
REVOKE ALL ON public.product_events FROM anon, authenticated;
REVOKE ALL ON public.ai_usage_events FROM anon, authenticated;
REVOKE ALL ON public.email_outbox FROM anon, authenticated;
REVOKE ALL ON public.email_preferences FROM anon, authenticated;
