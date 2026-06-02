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
