-- JobScraper Supabase MVP setup.
-- Run this in the Supabase SQL editor before opening the app to real users.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS public.app_state (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_state_updated_at
  ON public.app_state (updated_at DESC);

-- Owner-managed global job-site catalog.
-- Customers never select or mutate these records directly. The API matches
-- active entries to saved Preferences through country/city/region tags.
CREATE TABLE IF NOT EXISTS public.source_catalog (
  id text PRIMARY KEY,
  name text NOT NULL,
  adapter_id text NOT NULL,
  type text NOT NULL,
  url text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  priority integer NOT NULL DEFAULT 100,
  cadence_minutes integer NOT NULL DEFAULT 180,
  tags text[] NOT NULL DEFAULT '{}',
  required_env text[] NOT NULL DEFAULT '{}',
  access_method text NOT NULL DEFAULT 'public_feed',
  verification_status text NOT NULL DEFAULT 'verified',
  permission_required boolean NOT NULL DEFAULT false,
  permission_reference text,
  authorization_url text,
  documentation_url text,
  terms_url text,
  setup_steps text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_source_catalog_active_priority
  ON public.source_catalog (is_active, priority, name);

ALTER TABLE public.source_catalog
  ADD COLUMN IF NOT EXISTS access_method text NOT NULL DEFAULT 'public_feed',
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'verified',
  ADD COLUMN IF NOT EXISTS permission_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS permission_reference text,
  ADD COLUMN IF NOT EXISTS authorization_url text,
  ADD COLUMN IF NOT EXISTS documentation_url text,
  ADD COLUMN IF NOT EXISTS terms_url text,
  ADD COLUMN IF NOT EXISTS setup_steps text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.source_catalog ENABLE ROW LEVEL SECURITY;

-- Private CV file bucket.
-- This bucket is used by the backend API through Supabase's S3-compatible storage endpoint.
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'jobscraper-cvs',
  'jobscraper-cvs',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Keep CV objects private. Do not add public read policies for this bucket.
-- The current backend uploads files server-side and stores only the private object key in app_state.
