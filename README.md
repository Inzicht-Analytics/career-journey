# My Career Journey

A private, personal job-search workspace for managing opportunities, evaluating role fit, and organising applications.

## Product boundaries

- This is a standalone application and repository. It does not share code, authentication, databases, storage, or deployment resources with Feno.
- Designed initially for one user, with row-level security so the data model remains safe by default.
- Target opportunities: South Africa, UK / Europe, and international remote roles.
- Preferred roles: Senior, Lead, and Principal technical business analysis / business systems roles.
- Preferred compensation: R70,000–R90,000 per month. This is a preference, not a hard minimum.
- Work arrangement: fully remote, or hybrid only for a short onboarding period before becoming fully remote.
- Permanent and contract work are both welcome.

## Stack

- React + TypeScript + Vite
- Supabase for authentication, Postgres and private file storage
- GitHub Actions for CI
- Vercel is the planned hosting target

## Supabase project

A dedicated Supabase project has been provisioned:

- Project ref: `duujovqubfxidurbtnrj`
- Region: London (`eu-west-2`)
- Project URL: `https://duujovqubfxidurbtnrj.supabase.co`

See [Supabase setup](docs/SUPABASE_SETUP.md) for local configuration and authentication setup. Never use Feno's Supabase credentials.

## Getting started

1. Install Node.js (current LTS) and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and add the project's publishable key.
4. Run `npm run dev`.

The Supabase database schema and private document bucket are provisioned. The current feature branch now includes email magic-link authentication and RLS-backed opportunity loading, saving and deletion. Auth redirect URLs and SMTP still need project configuration, followed by a real sign-in and end-to-end persistence test.

## Scripts

- `npm run dev` — local development
- `npm run build` — production build
- `npm run preview` — preview production build
- `npm run typecheck` — TypeScript checks

## Project map

- `src/` — application source
- `docs/PRODUCT_REQUIREMENTS.md` — product scope and acceptance criteria
- `docs/ARCHITECTURE.md` — technical architecture and boundaries
- `docs/DECISIONS.md` — recorded architecture decisions
- `docs/SUPABASE_SETUP.md` — provisioned backend and local setup
- `supabase/migrations/` — database migrations
- `.github/workflows/` — CI

## Security

Never commit secrets or real CV / application documents. Use only the publishable key in browser configuration; keep secret/service-role keys server-side only. All user-owned records are protected by database RLS.
