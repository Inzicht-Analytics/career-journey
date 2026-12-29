# My Career Journey

A personal job-search workspace: track opportunities, see how well each role fits and why, find listings on employers' own job boards, and draft applications.

**Live at https://career-journey-two.vercel.app** (sign-in required). The code is public; each account's data is private to that account.

## What it does

- **Opportunities:** add, edit, search and filter roles, and move each one through nine statuses from *Saved* to *Offer* or *Archived*.
- **Follow-ups:** set a date and time on a role and see what is overdue, due today and upcoming.
- **Fit score:** a score out of 100 across six weighted areas, with the reasons and any warnings shown. It supports a decision; it does not predict a hiring outcome.
- **Discover jobs:** import listings from the Greenhouse and Lever boards of employers you choose, ranked by fit. Links open five South African job sites to search by hand.
- **Application drafts:** keep one master CV, and draft a CV and cover letter for each role. Drafts are built from your own text by fixed rules, not AI, and download as `.txt`.

Nothing is ever sent to an employer.

## Product boundaries

- This is a standalone application and repository. It does not share code, authentication, databases, storage, or deployment resources with Feno.
- Designed initially for one user, with row-level security so the data model remains safe by default.
- Target opportunities: South Africa, UK / Europe, and international remote roles.
- Preferred roles: Senior, Lead, and Principal technical business analysis / business systems roles.
- Preferred compensation: R70,000–R90,000 per month. This is a preference, not a hard minimum.
- Work arrangement: fully remote, or hybrid only for a short onboarding period before becoming fully remote.
- Permanent and contract work are both welcome.

## Stack

- React, TypeScript and Vite
- Supabase for sign-in, Postgres and one Edge Function
- GitHub Actions for CI
- Vercel for hosting: `main` is production, and each pull request gets a preview

## Getting started

You need Node.js **22.12 or later** and npm.

1. Run `npm install`.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's publishable key.
3. Run `npm run dev` and open http://localhost:5173.

Sign in with an email link or GitHub. For sign-in to return to your local app, its address must be in the Supabase redirect list: see [Supabase setup](docs/SUPABASE_SETUP.md).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts local development |
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks the types and builds for production |
| `npm run preview` | Serves the production build locally |

CI runs the type check, tests and build on every pull request and on `main`. The browser checks are run by hand: see [acceptance testing](docs/ACCEPTANCE_TESTING.md).

## Discover jobs

1. Select **Add employer board** and enter the employer's name, provider and *board token* or *site slug*, as shown on its official careers site.
2. Select **Refresh listings** to import from up to 20 boards, 300 listings each.
3. Filter by text, role, review status, minimum fit and work arrangement. The list shows the latest 500 imports.
4. Select **Save to opportunities** to track a listing.

Know the limits:

- It only covers the boards you add, so it is not a full job search. With no boards there are no listings.
- Refresh is manual, not scheduled.
- A board may leave out salary, industry or hiring restrictions, and links can go stale. A neutral score does not mean you are eligible. Check the original advert before you apply.

See [employer board setup](docs/ATS_BOARD_SETUP.md) and the [vacancy discovery design](docs/VACANCY_DISCOVERY.md).

## Project map

| Path | What it holds |
| --- | --- |
| `src/` | The app |
| `supabase/functions/sync-employer-jobs/` | Edge Function that imports listings |
| `supabase/migrations/` | Database migrations |
| `tests/`, `tests/acceptance/` | Unit tests and browser checks |
| `.github/workflows/ci.yml` | CI |
| `.github/workflows/devpilot-pilot.yml`, [`.github/devpilot/`](.github/devpilot/README.md) | The supervised [DevPilot](https://github.com/Inzicht-Analytics/devpilot) pilot, started by hand |

## Documentation

- [Product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Architecture](docs/ARCHITECTURE.md) and [decisions](docs/DECISIONS.md)
- [Supabase setup](docs/SUPABASE_SETUP.md) and [GitHub sign-in setup](docs/GITHUB_OAUTH_SETUP.md)
- [Employer board setup](docs/ATS_BOARD_SETUP.md) and [vacancy discovery design](docs/VACANCY_DISCOVERY.md)
- [Acceptance testing](docs/ACCEPTANCE_TESTING.md)
- [Phase 2 delivery notes](docs/PHASE_2.md)
- [Current roadmap](https://github.com/Inzicht-Analytics/career-journey/issues/21)

## Security

- Never commit secrets, or real CVs and application documents.
- Use only the publishable key in the browser. Keep secret and service-role keys on the server.
- Row-level security protects every user-owned record.
- Never use Feno's Supabase credentials. This app has its own project (`duujovqubfxidurbtnrj`, London).
- Merge to `main` only after CI passes and the owner approves. A merge deploys to production. CodeRabbit review is paused (since December 2026) and is not required.
