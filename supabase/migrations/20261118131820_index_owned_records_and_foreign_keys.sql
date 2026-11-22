create index if not exists employer_boards_user_id_idx on public.employer_boards(user_id);
create index if not exists imported_vacancies_employer_board_id_idx on public.imported_vacancies(employer_board_id);
create index if not exists contacts_user_id_idx on public.contacts(user_id);
create index if not exists contacts_opportunity_id_idx on public.contacts(opportunity_id);
create index if not exists reminders_user_id_idx on public.reminders(user_id);
create index if not exists reminders_opportunity_id_idx on public.reminders(opportunity_id);
create index if not exists application_documents_user_id_idx on public.application_documents(user_id);
create index if not exists application_documents_opportunity_id_idx on public.application_documents(opportunity_id);
