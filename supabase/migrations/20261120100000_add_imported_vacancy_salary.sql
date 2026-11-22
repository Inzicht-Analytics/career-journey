-- Add nullable, conservatively parsed salary fields to imported ATS vacancies.
-- Existing rows remain valid; unsupported salary intervals stay unscored.
alter table public.imported_vacancies
  add column if not exists salary_min numeric,
  add column if not exists salary_max numeric,
  add column if not exists salary_currency text,
  add column if not exists salary_period text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'imported_vacancies_salary_period_check'
      AND conrelid = 'public.imported_vacancies'::regclass
  ) THEN
    ALTER TABLE public.imported_vacancies
      ADD CONSTRAINT imported_vacancies_salary_period_check
      CHECK (salary_period IS NULL OR salary_period IN ('month', 'year'));
  END IF;
END
$$;
