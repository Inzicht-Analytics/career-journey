# Architecture

## Principles

- Standalone product boundary: Career Journey owns its repository, Supabase project, auth, storage, deployment and environment variables.
- No fork or bulk copy of Feno. Reuse only general engineering lessons and quality practices.
- Start with a lightweight React + TypeScript + Vite client.
- Keep scoring logic deterministic, testable and explainable; separate it from UI components.
- Treat imported advert text and external URLs as untrusted input.

## Planned topology

Browser (React / TypeScript / Vite)
- Supabase Auth session
- Supabase Postgres through the public client key and user-scoped RLS
- Supabase Storage for private CV and application documents

GitHub Actions
- Typecheck and production build on pushes and pull requests

Vercel
- Static frontend hosting; environment-specific Supabase URL and anon key

## Supabase

A dedicated Supabase project must be provisioned for Career Journey. Do not point this app at Feno's project. Apply migrations from `supabase/migrations`. Enable RLS on every table containing personal or application data. Storage buckets for CVs and cover letters must be private, with user-scoped policies.

The browser may use only the publishable/anon key. Never expose a service-role key in frontend environment variables. Any future privileged integrations or secret-bearing API calls must run in an appropriately secured server-side function.

## Data domains

- profiles: user career preferences and profile metadata
- opportunities: captured adverts and application status
- fit_assessments: explainable score breakdown and evidence
- contacts: recruiters and professional contacts
- reminders: follow-up dates and actions
- documents: private file metadata / storage paths
- interview_notes: preparation and interview records

## Fit scoring

Keep weights in a versioned, testable scoring module. Store the score-model version with each assessment so historical scores remain interpretable. Screening flags (e.g. not eligible to hire in South Africa, hybrid not compatible) must remain visible independently of the numeric score.

## Privacy and security

- RLS on every user-owned table.
- Validate and constrain uploaded file types and sizes.
- Do not log CV contents, contact details, access tokens or full advert text.
- Use least-privilege integrations and explicit user consent.
- Retention and deletion flows must cover database rows and stored documents.
