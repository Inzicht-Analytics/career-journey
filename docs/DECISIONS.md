# Architecture decision log

## 001 — Keep Career Journey separate from Feno
**Status:** Accepted

Career Journey has its own private repository, dedicated Supabase project, authentication, storage, deployment and secrets. No shared application data or database. This avoids permission, privacy and operational coupling.

## 002 — Use React, TypeScript and Vite
**Status:** Accepted

Use a lightweight client application with a static deployment target. This follows proven engineering patterns without copying Feno's codebase.

## 003 — Salary range is a preference, not a hard filter
**Status:** Accepted

R70,000–R90,000 per month is the target band. Roles outside it remain assessable and receive a lower salary-alignment score where appropriate.

## 004 — Contract and permanent roles are equally acceptable
**Status:** Accepted

Employment type is not a fit-score penalty. Compare the relevant terms transparently: contract duration / renewal / rate basis and permanent benefits.

## 005 — Remote-first with limited onboarding flexibility
**Status:** Accepted

Fully remote is preferred. Hybrid can be considered only where the advert or employer confirms a short onboarding period followed by fully remote work.

## 006 — Explainable weighted fit model
**Status:** Accepted

Use the six dimensions and weights documented in PRODUCT_REQUIREMENTS.md. Scores are decision support, not a prediction of hiring outcomes.
