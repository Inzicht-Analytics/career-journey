-- Preserve the role classification fields captured by the Career Journey UI.
alter table public.opportunities
  add column if not exists seniority text,
  add column if not exists industry text;

alter table public.opportunities
  drop constraint if exists opportunities_employment_type_check;

alter table public.opportunities
  add constraint opportunities_employment_type_check
  check (employment_type in ('permanent','contract','temporary','unknown','either'));
