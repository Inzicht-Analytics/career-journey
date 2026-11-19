# Configuring employer vacancy boards

Career Journey reads *public employer-specific* Greenhouse and Lever ATS feeds. It does not scrape arbitrary URLs or search all job websites.

## Add boards from the signed-in Preview app

1. Go to **Discover jobs** → **Add employer board**.
2. Open the employer's *official* careers site and follow its job-board link.
3. Select the matching provider. Enter the employer name and the exact board token or Lever site slug, **not** the entire careers URL. For Lever, select **Global** or **EU** based on the employer's official Lever API instance. Never guess a token or instance from a company name.
4. Optionally record the market/region. Save.
5. Select **Refresh listings**. The authenticated Edge Function imports jobs into your own Supabase records, preserving previous saved/dismissed review statuses.
6. Inspect match explanations, original job posting and hiring eligibility. Save a suitable listing to **My opportunities** if you want to track it.

### Supported public ATS APIs

- Greenhouse: `https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true`
- Lever Global: `https://api.lever.co/v0/postings/{site}?mode=json`
- Lever EU: `https://api.eu.lever.co/v0/postings/{site}?mode=json`

The board token/site slug is restricted to letters, numbers, hyphens and underscores. Unsupported or incorrectly configured boards report a sync error; they do not trigger fallback scraping.

## Deploy the Edge Function

Use the dedicated Supabase project `duujovqubfxidurbtnrj`.

Deploy `supabase/functions/sync-employer-jobs/index.ts` as the `sync-employer-jobs` Edge Function with **JWT verification enabled**. It reads the standard Supabase project URL and anon key from the hosted function's environment. The frontend invokes it through the authenticated Supabase client and automatically sends the user's session JWT.

The function queries **employer_boards** and writes to **imported_vacancies**, the existing hosted schema (not the obsolete `discovered_jobs` table from an earlier prototype). It enforces fixed provider hosts (Greenhouse, Lever Global and Lever EU), disables redirects, caps provider response bytes, enforces timeouts, limits to 20 configured active boards and 300 jobs per board, and skips boards synced less than five minutes ago. Records are marked stale after 14 days without another successful retrieval.

All reads and writes use the signed-in user's RLS permissions. No service-role credentials are needed by the function or exposed to the browser.

## Operational boundaries

- Board refresh is manual. There is **no scheduled background job discovery** yet.
- No preconfigured employer boards or sample vacancies are presented as real live listings.
- Imported jobs are suggestions only, not submitted applications. Original adverts must be checked before applying.
- Scores are indicative and limited by incomplete job descriptions. Hiring eligibility from South Africa, true remote conditions and salaries must be independently verified.
- Only the latest 500 imported records appear in the first release; older rows remain in the database.
- GitHub PR changes require CI and CodeRabbit review before merging.
