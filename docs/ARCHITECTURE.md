# Architecture

## Principles

- Standalone product boundary: Career Journey owns its repository, Supabase project, auth, storage, deployment and environment variables.
- No fork or bulk copy of Feno. Reuse only general engineering lessons and quality practices.
- Start with a lightweight React + TypeScript + Vite client.
- Keep scoring logic deterministic, testable and explainable; separate it from UI components.
- Treat imported advert text and external URLs as untrusted input.

## How it fits together

```mermaid
flowchart LR
  Browser["Browser<br/>React app"] -- "publishable key + user session" --> Auth["Supabase Auth"]
  Browser --> DB[("Supabase Postgres<br/>row-level security")]
  Browser -- "Refresh listings" --> Sync["sync-employer-jobs<br/>Edge Function"]
  Sync -- "public job feeds" --> ATS["Greenhouse and Lever"]
  Sync -- "as the signed-in user" --> DB
  Vercel["Vercel"] -- "static files" --> Browser
```

- **Browser:** the React app reads and writes Postgres directly as the signed-in user. It works out fit scores and application drafts itself.
- **Edge Function:** the only server code. It calls fixed Greenhouse and Lever addresses, never one a user typed. See [employer board setup](ATS_BOARD_SETUP.md).
- **GitHub Actions:** type check, unit tests and production build on pull requests and `main`.
- **Vercel:** static hosting. `main` is production; pull requests get previews.

## Supabase

Career Journey has its own Supabase project (see [Supabase setup](SUPABASE_SETUP.md)). Do not point this app at Feno's project. Schema changes go through `supabase/migrations`. Every table containing personal or application data must have RLS enabled. Storage buckets for CVs and cover letters must be private, with user-scoped policies.

The browser may use only the publishable/anon key. Never expose a service-role key in frontend environment variables. Any future integration that needs a secret must run in a secured server-side function.

## Data domains

| Table | Holds | Used by the app |
| --- | --- | --- |
| `opportunities` | Tracked roles, status, notes and follow-up date | Yes |
| `employer_boards` | The job boards a user added, and their last sync | Yes |
| `imported_vacancies` | Imported listings and their review status | Yes |
| `application_drafts` | The master CV and each role's CV and cover letter | Yes |
| `profiles` | Career preferences | Not yet; preferences are in the code |
| `contacts` | Recruiters and professional contacts | Not yet |
| `reminders` | Separate reminders | Not yet; follow-ups use `opportunities` |
| `application_documents` | Details of uploaded files | Not yet |

The private Storage bucket `career-documents` also exists, but the app has no uploads yet.

Each draft carries a revision. If another device saved first, the app refuses to overwrite it and asks the user to reload.

## Fit scoring

The weights live in `src/lib/scoring.ts`, with tests in `tests/scoring.test.mjs`. Scores are worked out when shown and are not stored, so changing a weight changes every score. If scores are ever stored, store the model version with them. Screening flags (e.g. not eligible to hire in South Africa, hybrid not compatible) must remain visible independently of the numeric score.

## Privacy and security

- RLS on every user-owned table.
- Validate and constrain uploaded file types and sizes, once uploads exist.
- Do not log CV contents, contact details, access tokens or full advert text.
- Use least-privilege integrations and explicit user consent.
- Retention and deletion flows must cover database rows and stored documents.
