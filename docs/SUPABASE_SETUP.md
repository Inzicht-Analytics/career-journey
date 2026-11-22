# Supabase setup

Career Journey uses its own Supabase project, separate from Feno.

- Project ref: `duujovqubfxidurbtnrj`
- Region: `eu-west-2` (London)
- Project URL: `https://duujovqubfxidurbtnrj.supabase.co`
- Browser key: the project's publishable key only.
- Never put a secret/service-role key in a Vite environment variable or browser bundle.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL=https://duujovqubfxidurbtnrj.supabase.co`.
3. Set `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's publishable key from Project Settings → API Keys.
4. Add the local development origin (normally `http://localhost:5173`) to Authentication → URL Configuration → Redirect URLs.
5. Run `npm install` and `npm run dev`.

## Authentication

The client now uses Supabase Auth email magic links via `signInWithOtp`. Email auth is enabled by default on Supabase projects. Set the Site URL to the deployed Career Journey origin and allow each exact redirect origin used for local development and production. The app redirects back to the current origin after the user clicks the link.

Supabase's built-in email service is evaluation-only: it sends only to email addresses belonging to the Supabase organisation team and is currently limited to 2 messages per hour. Before relying on sign-in for regular use, configure a custom SMTP provider in Authentication → SMTP Settings and verify the sender domain. Never commit SMTP credentials. See the [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp).

## Data persistence

After sign-in, opportunities are loaded from and upserted to `public.opportunities`. Deletes are sent to Postgres. The client relies on authenticated-user RLS policies; it does not use a service-role key. The opportunity adapter maps the UI's `preparing` status to the database's `ready_to_apply` status and normalises unsupported employment values to `unknown`.

The hosted database provisions profiles, opportunities, employer boards, imported vacancies, contacts, reminders, application document metadata, and the private `career-documents` Storage bucket. All application tables have RLS enabled and owner-scoped policies.

## Remaining integration work

- Run a real magic-link sign-in using the intended account after URL configuration and SMTP are set.
- Verify create, edit, status update, delete, refresh, and cross-device persistence with an authenticated user.
- Configure deployment environment variables and the production redirect URL when the hosting target is selected.
- Add profile editing, document uploads, reminders, and ATS discovery UI in subsequent increments.

## Deploying migrations

The SQL migrations in `supabase/migrations` are versioned with the hosted project's migration history. Apply future changes through reviewed migrations and verify with the Supabase advisors.
