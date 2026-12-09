create table public.application_drafts (
  user_id uuid not null references auth.users(id) on delete cascade,
  document_key text not null check (length(document_key) between 1 and 512),
  cv text not null,
  letter text not null default '',
  applicant_name text not null default '',
  revision uuid not null default gen_random_uuid(),
  primary key (user_id, document_key)
);

alter table public.application_drafts enable row level security;
revoke all on public.application_drafts from public, anon, authenticated;
grant select, insert, update on public.application_drafts to authenticated;
create policy own_application_drafts on public.application_drafts
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
