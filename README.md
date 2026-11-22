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
- Vercel hosts the current Preview deployment; production remains on `main`

## Supabase project

A dedicated Supabase project has been provisioned:

- Project ref: `duujovqubfxidurbtnrj`
- Region: London (`eu-west-2`)
- Project URL: `https://duujovqubfxidurbtnrj.supabase.co`

See [Supabase setup](docs/SUPABASE_SETUP.md) for local configuration and authentication setup, and [GitHub OAuth setup](docs/GITHUB_OAUTH_SETUP.md) to enable optional GitHub sign-in. Never use Feno's Supabase credentials.

## Getting started

1. Install Node.js **22.12+** (a current Node 22 LTS release is recommended) and npm. The regression test runner uses Node.js TypeScript type stripping.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and add the project's publishable key.
4. Run `npm run dev`.

The Supabase database schema and private document bucket are provisioned. Magic-link email sign-in and opportunity create/edit/delete persistence have been verified by an authenticated user on the Preview app (18 November 2026). Keep production on `main` until CI, CodeRabbit review and discovery workflow testing are complete.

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


## Employer-board discovery and job matching (Preview)

The **Discover jobs** section can manage employer-specific Greenhouse and Lever public boards, import up to 300 listings per board on a manual refresh, and rank the most recent 500 imported vacancies using the existing explainable fit model. Filters include text, review status and minimum fit.

- Select **Add employer board** and enter the real employer's name, ATS provider and *board token/site slug* as shown by its official careers site.
- Select **Refresh listings** to invoke the authenticated Supabase `sync-employer-jobs` Edge Function. The function uses the signed-in user's JWT with owner-scoped RLS; it does not crawl arbitrary websites.
- Inspect source, last retrieval date, fit breakdown and screening caveats. **Save to opportunities** is always an explicit user action; no applications are sent.
- An employer's board API may omit salary, industry, remote/hiring restrictions or full job text. Neutral/unverified scoring is not proof of eligibility. Links can go stale.
- This is not a comprehensive job search: without configured, verified boards there will be no discovered vacancies. Refresh is user-triggered, not scheduled.
- Do not merge changes to `main` before GitHub CI passes, CodeRabbit has reviewed the PR, review findings are addressed, the updated `sync-employer-jobs` Supabase Edge Function has been deployed and verified, Preview OAuth/persistence/discovery flows have been tested, and the repository owner explicitly approves the merge.

See [employer board setup](docs/ATS_BOARD_SETUP.md) and [vacancy discovery design](docs/VACANCY_DISCOVERY.md).
