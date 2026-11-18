# Phase 2 — opportunity capture and fit scoring

## Delivered in this phase

- Typed opportunity model and application-status vocabulary.
- Browser-local persistence for a working single-device prototype.
- Manual job capture form with advert URL, company, role, location, work arrangement, employment type, seniority, industry, salary basis and description.
- Opportunity list with text search and status filtering.
- Deterministic, explainable weighted fit assessment.
- Independent screening flags for remote suitability, South Africa hiring eligibility, missing salary and unknown employment type.
- Source-adapter contract and initial search profile for future trusted job-board integrations.
- Database migration additions for source provenance and future provider imports.

## Deliberate limitations

- Opportunities are currently stored in this browser's local storage. They are not yet synced, backed up or available on another device.
- The URL is stored as provenance; this client does not scrape arbitrary websites. Job-board pages often block browser scraping and untrusted URLs require server-side validation.
- No live job-search provider is configured. Search connectors must be selected and implemented server-side before results can be labelled live.
- Currency conversion is intentionally not guessed. Non-ZAR salary is flagged until a dated FX source is connected.
- Fit scores are heuristic decision support, not an employment or hiring prediction.

## Vacancy source research

A provider strategy is documented in [VACANCY_DISCOVERY.md](./VACANCY_DISCOVERY.md). The first integrations should use employer-owned Greenhouse and Lever public feeds, with an employer-board registry. Ashby requires a jobsRead permission and listedOnly=true for public display. These are employer-board feeds, not a universal job-search index; broad discovery requires a licensed search provider or a curated board registry.

## Next integration work

1. Provision dedicated Supabase project and configure Auth.
2. Apply migrations and implement authenticated CRUD / RLS-backed sync.
3. Add server-side job-board source adapters (e.g. supported public ATS feeds) and a user-reviewed import queue.
4. Add a dated FX provider and salary normalisation.
5. Add reminders, private document storage, interview notes and calendar/email integrations with explicit consent.
