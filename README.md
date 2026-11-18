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
- Supabase for authentication, Postgres and file storage (dedicated project to be provisioned)
- GitHub Actions for CI
- Vercel is the planned hosting target

## Getting started

1. Install Node.js (current LTS) and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and fill in the dedicated Supabase project values when provisioned.
4. Run `npm run dev`.

The app shell currently runs without Supabase credentials. Authentication and persistence are not enabled until a dedicated Supabase project is configured.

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
- `supabase/migrations/` — database migrations
- `.github/workflows/` — CI

## Security

Never commit secrets or real CV / application documents. Use environment variables for public client configuration, and keep service-role keys server-side only. All user-owned records must be protected by database RLS.
