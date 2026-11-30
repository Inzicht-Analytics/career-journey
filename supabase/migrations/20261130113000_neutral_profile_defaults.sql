-- Preserve existing private profiles; only change defaults for future inserts.
 alter table public.profiles
  alter column target_salary_min drop default,
  alter column target_salary_max drop default,
  alter column preferred_markets set default '{}'::text[],
  alter column preferred_seniority set default '{}'::text[],
  alter column preferred_roles set default '{}'::text[],
  alter column employment_types set default '{}'::text[];

-- Unconfigured preferences are neutral; preserve existing rows and ownership policies.
alter table public.profiles
  alter column salary_currency drop default,
  alter column salary_currency drop not null,
  alter column remote_policy drop default,
  alter column remote_policy drop not null;
