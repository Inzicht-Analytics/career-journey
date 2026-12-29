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

People sign in with an email magic link (`signInWithOtp`) or, if it is set up, [GitHub](GITHUB_OAUTH_SETUP.md). Email auth is enabled by default on Supabase projects. Set the Site URL to the deployed Career Journey origin and allow each exact redirect origin used for local development and production. The app redirects back to the current origin after the user clicks the link.

Supabase's built-in email service is evaluation-only: it sends only to email addresses belonging to the Supabase organisation team and is currently limited to 2 messages per hour. Before relying on sign-in for regular use, configure a custom SMTP provider in Authentication → SMTP Settings and verify the sender domain. Never commit SMTP credentials. See the [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp).

## Data persistence

After sign-in, opportunities are loaded from and upserted to `public.opportunities`. Deletes are sent to Postgres. The client relies on authenticated-user RLS policies; it does not use a service-role key. The opportunity adapter maps the UI's `preparing` status to the database's `ready_to_apply` status and normalises unsupported employment values to `unknown`.

The hosted database provisions profiles, opportunities, employer boards, imported vacancies, contacts, reminders, application document metadata, application drafts, and the private `career-documents` Storage bucket. All application tables have RLS enabled and owner-scoped policies.

The app does not use profiles, contacts, reminders, document metadata or the Storage bucket yet. See [Architecture](ARCHITECTURE.md#data-domains).

An authenticated user verified magic-link sign-in, and creating, editing and deleting opportunities, on 18 November 2026.

## Hosting

In Vercel, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for each environment that builds the app. Add the production address, `https://career-journey-two.vercel.app`, to the Supabase redirect URLs.

## Edge Function

`sync-employer-jobs` imports job listings. To deploy it, see [employer board setup](ATS_BOARD_SETUP.md#deploy-the-edge-function).

## Deploying migrations

The SQL migrations in `supabase/migrations` are versioned with the hosted project's migration history. Apply future changes through reviewed migrations and verify with the Supabase advisors.
