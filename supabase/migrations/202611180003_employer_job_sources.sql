-- User-managed employer ATS board registry and imported vacancy records.
create table if not exists public.employer_boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_name text not null,
  provider text not null check (provider in ('greenhouse','lever')),
  board_token text not null,
  region text,
  enabled boolean not null default true,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id, provider, board_token)
);

create table if not exists public.discovered_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_board_id uuid references public.employer_boards(id) on delete set null,
  provider text not null,
  external_job_id text not null,
  title text not null,
  employer_name text not null,
  location_text text,
  canonical_url text not null,
  description_text text,
  published_at timestamptz,
  retrieved_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','reviewed','saved','dismissed','stale')),
  unique(user_id, provider, external_job_id)
);

create index if not exists employer_boards_user_enabled_idx on public.employer_boards(user_id, enabled);
create index if not exists discovered_jobs_user_retrieved_idx on public.discovered_jobs(user_id, retrieved_at desc);

alter table public.employer_boards enable row level security;
alter table public.discovered_jobs enable row level security;

create policy "Users manage their own employer boards"
  on public.employer_boards for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage their own discovered jobs"
  on public.discovered_jobs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
