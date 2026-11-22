-- Applied to the dedicated hosted Career Journey project as 20261119084254.
-- Preserve existing board records: all previously configured Lever boards use the global host.
alter table public.employer_boards
  add column lever_instance text not null default 'global';

alter table public.employer_boards
  add constraint employer_boards_lever_instance_check
  check (lever_instance in ('global', 'eu'));
