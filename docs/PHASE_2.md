# Phase 2 — opportunity capture and fit scoring

Delivery notes for a finished phase, now live on `main`. For current work, see the [roadmap issue](https://github.com/Inzicht-Analytics/career-journey/issues/21).

## Delivered in this phase

- Typed opportunity model and application-status vocabulary.
- Authenticated, account-scoped Supabase persistence for captured opportunities.
- Manual job capture form with advert URL, company, role, location, work arrangement, employment type, seniority, industry, salary basis and description.
- Opportunity list with text search and status filtering.
- Deterministic, explainable weighted fit assessment.
- Independent screening flags for remote suitability, South Africa hiring eligibility, missing salary and unknown employment type.
- Source-adapter contract and initial search profile for future trusted job-board integrations.
- Database migration additions for source provenance and future provider imports.

## Deliberate limitations

- Opportunities are stored in Supabase and retrieved for the authenticated account, including across supported devices. An opportunity is considered saved only after the database confirms the write. See [Supabase setup](./SUPABASE_SETUP.md).
- The URL is stored as provenance; this client does not scrape arbitrary websites. Job-board pages often block browser scraping and untrusted URLs require server-side validation.
- Greenhouse and Lever public employer-board discovery is available, using verified employer-specific board tokens. This is not global job search. See [ATS setup](./ATS_BOARD_SETUP.md).
- Currency conversion is intentionally not guessed. Non-ZAR salary is flagged until a dated FX source is connected.
- Fit scores are heuristic decision support, not an employment or hiring prediction.

## Vacancy source research

A provider strategy is documented in [VACANCY_DISCOVERY.md](./VACANCY_DISCOVERY.md). The first integrations use employer-owned Greenhouse and Lever public feeds, with an employer-board registry. Ashby requires a jobsRead permission and listedOnly=true for public display. These are employer-board feeds, not a universal job-search index; broad discovery requires a licensed search provider or a curated board registry.

## Delivered since

- Greenhouse and Lever board import with a review queue.
- Follow-up dates, with overdue, due today and upcoming lists.
- A master CV, and CV and cover-letter drafts for each role.

## Not built yet

- A dated FX provider and salary normalisation.
- File uploads, interview notes, and calendar or email integrations with explicit consent.
