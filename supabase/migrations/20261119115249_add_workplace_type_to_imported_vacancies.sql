-- Preserve Lever's structured workplace type for reliable remote/hybrid scoring.
-- Existing imported vacancies remain unchanged (null means not supplied by the ATS).
alter table public.imported_vacancies add column workplace_type text;
alter table public.imported_vacancies add constraint imported_vacancies_workplace_type_check
  check (workplace_type in ('remote', 'hybrid', 'onsite'));