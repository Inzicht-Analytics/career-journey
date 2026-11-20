-- Add nullable, conservatively parsed salary fields to imported ATS vacancies.
-- Existing rows remain valid; unsupported salary intervals stay unscored.
alter table public.imported_vacancies
  add column if not exists salary_min numeric,
  add column if not exists salary_max numeric,
  add column if not exists salary_currency text,
  add column if not exists salary_period text;

alter table public.imported_vacancies
  add constraint imported_vacancies_salary_period_check
  check (salary_period is null or salary_period in ('month', 'year'));
