# Career Journey acceptance testing

## Local browser smoke tests

Two tests run the app on a narrow browser viewport with synthetic Supabase responses. Neither calls a real Supabase project or ATS.

| Test | What it verifies |
| --- | --- |
| `tests/acceptance/workspace.mjs` | Form validation, follow-up persistence, the due list, status failure and retry, reload, and deletion |
| `tests/acceptance/discovery.mjs` | At 320 px: job discovery, a refresh where one board fails, saving a listing, and saving it again |

Install Playwright for the smoke tests without changing the application's lockfile, then provision Chromium if an executable is not already available.

```sh
npm ci
npm install --no-save --package-lock=false playwright@1.57.0
npx playwright install chromium
VITE_SUPABASE_URL=https://career-journey-fixture.supabase.co \
  VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_synthetic_fixture \
  npm run dev -- --port 3000 --strictPort
```

In a second terminal, run:

```sh
node tests/acceptance/workspace.mjs
node tests/acceptance/discovery.mjs
```

Each prints a line that starts with `Passed`. Set `CHROMIUM_PATH` to use an installed browser. Set `PLAYWRIGHT_MODULE` to an existing Playwright module if using a managed browser runner.

## Authenticated release acceptance

Use a deployment connected to a dedicated test Supabase project. Use two synthetic accounts and non-sensitive documents. Capture the deployment URL, Git commit, browser and viewport, and pass or fail for each scenario. Keep test credentials and session data out of the evidence.

| Scenario | Expected result |
| --- | --- |
| Sign in and sign out | The workspace loads after authentication. Sign-out and a fresh signed-out visit show the sign-in screen. |
| Track a synthetic opportunity | Create, edit, change status, reload, and delete. The saved details and status persist until deletion. |
| Follow up | Add an overdue, due-today, and upcoming date. Verify order and counts, archive and restore a due item, then clear its date. |
| Discovery and import | Refresh a known test employer board, check source and timestamp, save one listing, and save it again. One opportunity persists with its original source. A failed board does not erase successful imports. |
| Private access | Coordinate two-user isolation, unauthorized-write checks and private-document access with the security audit. Record the audit outcome for the release. |
| Mobile | Repeat tracking and discovery at 320 and 375 CSS pixels. Check horizontal overflow, form scrolling, focus, and access to save and status controls. |

Use test listings only. The acceptance flow ends inside the workspace and does not submit an application to an employer.
