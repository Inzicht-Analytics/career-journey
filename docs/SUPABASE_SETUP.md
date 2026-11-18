# Supabase setup

Career Journey uses its own Supabase project, separate from Feno.

- Project ref: `duujovqubfxidurbtnrj`
- Region: `eu-west-2` (London)
- Project URL: `https://duujovqubfxidurbtnrj.supabase.co`
- Publishable key: retrieve from Supabase project API Keys; it is intended for browser use.
- Never put a secret/service-role key in a Vite environment variable or browser bundle.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Paste the project's publishable key into `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm install` and `npm run dev`.

The current database migration provisions profiles, opportunities, employer boards, imported vacancies, contacts, reminders, private document metadata, and the private `career-documents` Storage bucket. All application tables have RLS enabled and owner-scoped policies.

## Authentication

Enable the authentication method(s) you intend to use in Supabase Authentication settings. The first release should use email OTP or magic links. Configure the deployed app's exact URL and local development URL in the Auth URL configuration before testing sign-in.

## Deploying migrations

The SQL migrations in `supabase/migrations` are versioned with the hosted project's migration history. Apply future changes through reviewed migrations and verify with the Supabase advisors.
