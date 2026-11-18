-- Career Journey initial schema. Keep in sync with the hosted project migration.
create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  target_salary_min numeric(12,2) default 70000,
  target_salary_max numeric(12,2) default 90000,
  salary_currency text not null default 'ZAR',
  preferred_markets text[] not null default array['South Africa','UK','Europe','International remote'],
  preferred_seniority text[] not null default array['Senior','Lead','Principal'],
  preferred_roles text[] not null default array['Technical Business Analyst','Lead Technical Business Analyst','Senior Business Analyst','Business Systems Analyst','IT Business Analyst','Technical Product Analyst'],
  remote_policy text not null default 'remote_or_short_onboarding_hybrid' check (remote_policy in ('remote_only','remote_or_short_onboarding_hybrid')),
  employment_types text[] not null default array['permanent','contract'],
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, company text not null, location text, market text,
  source_type text not null default 'manual' check (source_type in ('manual','url_import','employer_feed')),
  source_url text, description text,
  employment_type text check (employment_type in ('permanent','contract','temporary','unknown')),
  work_arrangement text check (work_arrangement in ('remote','hybrid','onsite','unknown')),
  salary_min numeric(14,2), salary_max numeric(14,2), salary_currency text,
  salary_period text check (salary_period in ('hour','day','month','year','unknown')),
  status text not null default 'saved' check (status in ('saved','researching','ready_to_apply','applied','interviewing','offer','rejected','withdrawn','archived')),
  fit_score integer check (fit_score between 0 and 100),
  fit_breakdown jsonb not null default '{}'::jsonb, screening_flags jsonb not null default '[]'::jsonb,
  notes text, date_found date not null default current_date, date_applied date, follow_up_at timestamptz,
  last_verified_at timestamptz, external_source text, external_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, external_source, external_id)
);
create index opportunities_user_status_idx on public.opportunities(user_id,status);
create index opportunities_user_updated_idx on public.opportunities(user_id,updated_at desc);
create index opportunities_follow_up_idx on public.opportunities(user_id,follow_up_at) where follow_up_at is not null;

create table public.employer_boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_name text not null, provider text not null check (provider in ('greenhouse','lever')),
  board_token text not null, region text, enabled boolean not null default true,
  last_synced_at timestamptz, last_sync_status text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id,provider,board_token)
);

create table public.imported_vacancies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_board_id uuid references public.employer_boards(id) on delete set null,
  employer_name text not null, title text not null, location text, description text,
  canonical_url text not null, provider text not null check (provider in ('greenhouse','lever')),
  external_id text not null, published_at timestamptz, source_updated_at timestamptz,
  retrieved_at timestamptz not null default now(), stale_at timestamptz,
  review_status text not null default 'new' check (review_status in ('new','reviewed','saved','dismissed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id,provider,external_id)
);
create index imported_vacancies_user_retrieved_idx on public.imported_vacancies(user_id,retrieved_at desc);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  full_name text not null, organisation text, role_title text, email text, linkedin_url text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete cascade,
  title text not null, due_at timestamptz not null, completed_at timestamptz, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.application_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  document_type text not null check (document_type in ('cv','cover_letter','portfolio','interview_notes','other')),
  file_name text not null, storage_path text not null, content_type text, created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy profiles_delete_own on public.profiles for delete to authenticated using ((select auth.uid()) = id);
grant select,insert,update,delete on public.profiles to authenticated;

do $$
declare t text;
begin
  foreach t in array array['opportunities','employer_boards','imported_vacancies','contacts','reminders','application_documents']
  loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',t||'_select_own',t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',t||'_insert_own',t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',t||'_update_own',t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',t||'_delete_own',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  end loop;
end $$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger opportunities_set_updated_at before update on public.opportunities for each row execute function public.set_updated_at();
create trigger employer_boards_set_updated_at before update on public.employer_boards for each row execute function public.set_updated_at();
create trigger imported_vacancies_set_updated_at before update on public.imported_vacancies for each row execute function public.set_updated_at();
create trigger contacts_set_updated_at before update on public.contacts for each row execute function public.set_updated_at();
create trigger reminders_set_updated_at before update on public.reminders for each row execute function public.set_updated_at();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('career-documents','career-documents',false,15728640,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain'])
on conflict (id) do nothing;
create policy "Users can read own career documents" on storage.objects for select to authenticated
using (bucket_id='career-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Users can upload own career documents" on storage.objects for insert to authenticated
with check (bucket_id='career-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Users can update own career documents" on storage.objects for update to authenticated
using (bucket_id='career-documents' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='career-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Users can delete own career documents" on storage.objects for delete to authenticated
using (bucket_id='career-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
