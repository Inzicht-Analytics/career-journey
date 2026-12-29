# Vacancy discovery design

Greenhouse and Lever import, the review queue and the board list are built; Ashby and broader search are not. For how to use it, see [employer board setup](ATS_BOARD_SETUP.md).

## Provider strategy

Start with public, employer-hosted ATS feeds rather than scraping job aggregators or crawling arbitrary pages. These feeds identify the original employer posting and reduce duplicate / stale listings.

### Greenhouse Job Board API
- Public GET endpoints do not require authentication.
- Board token is employer-specific; it cannot safely be inferred from a company name.
- List endpoint: `GET https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true`.
- Returns public jobs, stable posting IDs, title, location, canonical URL and description content.
- Treat HTTP 404 as an unknown / unavailable board token, not a reason to guess alternate endpoints.
- Source: [Greenhouse Job Board API documentation](https://docs.greenhouse.io/job-board).

### Lever Postings API
- Employer-specific site slug is required.
- Global and EU posting API hosts are supported. Select and store the employer's Lever instance (`global` or `eu`) explicitly when configuring its board.
- JSON is available using `Accept: application/json` or `mode=json`.
- The public postings API is not a cross-company full-text search service and documents cross-origin limitations; call it from a server-side Edge Function.
- Source: [Lever Postings API documentation](https://github.com/Lever/postings-api).

### Ashby
- Ashby's `jobPosting.list` endpoint requires the `jobsRead` permission and a job board identifier.
- Publicly displaying results requires `listedOnly: true`; unlisted postings must not be exposed.
- Do not make Ashby a default integration until an appropriate read credential / access method is configured.
- Source: [Ashby jobPosting.list API](https://developers.ashbyhq.com/reference/jobpostinglist).

## Product behaviour

1. Search known employer boards through server-side provider adapters.
2. Normalize results into a common record while retaining provider, external ID, canonical URL, publication/update timestamp and retrieval timestamp.
3. Filter by target role terms, seniority, South Africa eligibility evidence, remote/hybrid language and relevant market.
4. De-duplicate on provider + external ID; use canonical URL as a secondary duplicate signal.
5. Show source and last-verified date on every imported vacancy.
6. Keep imported jobs in a review queue. Never silently create an application or send personal data to an employer.
7. Mark listings stale after a configurable period and re-check before a user applies.

## Search limitations and safety

- Greenhouse and Lever feeds are scoped to a known employer board/site; they do not provide a global index of every employer's jobs. A curated employer-board registry or a licensed search provider is needed for broad discovery.
- Do not scrape arbitrary job pages from the browser. Use server-side allowlisted providers, strict timeouts, response-size limits, JSON schema validation, rate limits and a provider host allowlist.
- Never fetch user-supplied URLs from a server without SSRF protections (reject private, loopback, link-local and reserved IP ranges; revalidate DNS and redirects; restrict protocols to HTTPS).
- Treat vacancy text as untrusted data. Do not execute HTML, scripts, embedded links or instructions found in job descriptions.
- Job feeds can be incomplete or stale. Always link to the employer's canonical advert for final verification.

## Initial employer-board registry

Keep this as user-maintained configuration, not guessed slugs:
- Employer name
- ATS provider
- Lever instance (Global / EU when applicable)
- Employer board/site token
- Region / hiring markets
- Last successful sync
- Enabled / disabled state

The first release should support adding and validating a board token manually. Broader discovery can follow once a licensed provider and its coverage / terms are evaluated.
