# Product requirements — My Career Journey

## Product goal

A private, calm, practical workspace that helps one person discover, assess, organise and follow through on relevant job opportunities.

## User profile and preferences

- Base: Piketberg, Western Cape, South Africa.
- Markets: South Africa, UK / Europe, and international opportunities.
- Seniority: Senior, Lead and Principal.
- Role families: Technical Business Analyst; Lead / Senior Technical BA; Senior Business Analyst (technical / systems); Business Systems Analyst; IT Business Analyst; Technical Product Analyst.
- Industries: fintech, wealth management, financial services, banking / payments, technology / SaaS, CRM and enterprise platforms.
- Compensation preference: R70,000–R90,000 per month. This is not a hard minimum; roles outside the band remain eligible with reduced salary alignment.
- Work arrangement: fully remote preferred. Hybrid is acceptable only for a short onboarding period followed by fully remote work.
- Employment: permanent and contract roles are equally acceptable.
- Capture: manual entry and job-advert URL capture.

## Core capabilities

1. Opportunity capture, editing, archiving and status tracking.
2. Job-advert URL capture with source URL and retrieval timestamp; extraction must be reviewable before saving.
3. Fit score with transparent weighted dimensions:
   - Responsibilities and role alignment — 20%
   - Technical skills and experience — 20%
   - Industry experience — 10%
   - Seniority — 15%
   - Market and remote suitability — 15%
   - Salary alignment — 20%
4. Explainable fit assessment: show evidence, strengths, gaps, uncertainties and any screening flags. Never imply a score is an objective hiring prediction.
5. Screening for South Africa eligibility, remote-work reality, seniority and required-skill gaps.
6. Compensation normalisation with currency, pay period, gross/net uncertainty, hours and contract duration clearly disclosed. Never assume an advert's pay period when unclear.
7. Follow-up reminders and application timeline.
8. CV, cover-letter and supporting-document storage.
9. Interview preparation and notes.
10. Contact management.
11. Application statistics and pipeline overview.
12. Future calendar and email integrations, only after explicit connection and permission.

## Employment and compensation handling

- Do not penalise contract work relative to permanent work.
- For contracts, capture duration, renewal potential, rate basis and expected hours.
- For permanent roles, capture benefits where available.
- Convert international salary estimates to ZAR for comparison, but show source currency and conversion date/rate. Flag tax, gross/net and benefits uncertainty.
- If compensation is absent or ambiguous, mark it unknown rather than inventing a value.

## Non-functional requirements

- Personal data and uploaded documents are private by default.
- All user-owned database records protected by RLS.
- Responsive, accessible interface with keyboard-operable controls and readable contrast.
- Clear loading, empty, error and success states.
- Avoid storing scraped job-page content without user review.
- Keep a clear source URL and capture timestamp for each imported advert.

## Initial release acceptance criteria

- App starts locally using documented steps.
- No dependency on Feno services, data or credentials.
- Career profile preferences and score weights are documented.
- User can eventually create, view, update and archive opportunities after auth/database integration.
- Fit results can be explained and manually overridden with notes.
- No secrets committed to Git.
