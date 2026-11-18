# Configuring employer vacancy boards

This first discovery connector supports public Greenhouse and Lever employer boards.

## Before adding a board

Confirm the employer's official careers page and locate the Greenhouse board token or Lever site slug from that page. Do not guess tokens. The value is stored privately in `employer_boards` under the authenticated user's account.

## Greenhouse

The public board API uses:
`https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs?content=true`

## Lever

The public postings API uses:
`https://api.lever.co/v0/postings/{site}?mode=json`

The sync function only queries boards the signed-in user has configured and enabled. It upserts results by provider + external job ID and records retrieval time. It does not scrape arbitrary user-supplied URLs.

## Deployment

Deploy `sync-employer-jobs` to the dedicated Career Journey Supabase project after applying migrations. The function expects the standard Supabase URL and anon key environment variables and a valid user JWT. Configure `APP_ORIGIN` to the deployed Career Journey origin before production use.

## Current scope

- This is employer-board aggregation, not a global search engine.
- No employer board tokens are preloaded; the user must add official boards.
- Search relevance ranking, South Africa work-authorisation verification and UI board management remain follow-up work.
