-- Additional fields to support capture provenance and future discovery ingestion.
alter table public.opportunities
  add column if not exists source_name text,
  add column if not exists external_job_id text,
  add column if not exists published_at timestamptz,
  add column if not exists last_verified_at timestamptz,
  add column if not exists capture_method text not null default 'manual'
    check (capture_method in ('manual', 'url', 'provider')),
  add column if not exists salary_conversion jsonb not null default '{}'::jsonb;

create unique index if not exists opportunities_user_source_external_idx
  on public.opportunities(user_id, source_name, external_job_id)
  where external_job_id is not null;
