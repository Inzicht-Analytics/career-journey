-- Career Journey initial private data model.
-- Apply only to the dedicated Career Journey Supabase project.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  home_base text not null default 'Piketberg, Western Cape, South Africa',
  salary_target_min_monthly_zar numeric(12,2) not null default 70000,
  salary_target_max_monthly_zar numeric(12,2) not null default 90000,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_salary_range_check check (salary_target_min_monthly_zar <= salary_target_max_monthly_zar)
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  company text,
  source_url text,
  location_text text,
  work_arrangement text,
  employment_type text,
  seniority text,
  industry text,
  description text,
  salary_min numeric(14,2),
  salary_max numeric(14,2),
  salary_currency char(3),
  salary_period text,
  salary_is_gross boolean,
  contract_duration text,
  renewal_potential text,
  status text not null default 'saved',
  captured_at timestamptz not null default now(),
  closing_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunities_status_check check (status in ('saved','researching','preparing','applied','interviewing','offer','rejected','withdrawn','archived'))
);

create table if not exists public.fit_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  model_version text not null default '1.0',
  total_score numeric(5,2),
  dimension_scores jsonb not null default '{}'::jsonb,
  screening_flags jsonb not null default '[]'::jsonb,
  strengths jsonb not null default '[]'::jsonb,
  gaps jsonb not null default '[]'::jsonb,
  rationale text,
  assessed_at timestamptz not null default now(),
  constraint fit_assessments_score_check check (total_score is null or total_score between 0 and 100)
);

create index if not exists opportunities_user_status_idx on public.opportunities(user_id, status);
create index if not exists opportunities_user_captured_idx on public.opportunities(user_id, captured_at desc);
create index if not exists fit_assessments_user_opportunity_idx on public.fit_assessments(user_id, opportunity_id, assessed_at desc);

alter table public.profiles enable row level security;
alter table public.opportunities enable row level security;
alter table public.fit_assessments enable row level security;

create policy "Users manage their own profile"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users manage their own opportunities"
  on public.opportunities for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage their own fit assessments"
  on public.fit_assessments for all
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.opportunities o
      where o.id = opportunity_id and o.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.opportunities o
      where o.id = opportunity_id and o.user_id = auth.uid()
    )
  );

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger opportunities_set_updated_at
before update on public.opportunities
for each row execute function public.set_updated_at();
