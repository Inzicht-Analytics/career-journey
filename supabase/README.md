# Supabase setup

Create a **new, dedicated Supabase project** for Career Journey. Do not reuse Feno's project.

After provisioning:
1. Copy the project URL and publishable/anon key into local `.env.local`.
2. Apply SQL migrations in order using the Supabase CLI or SQL editor.
3. Enable email authentication and configure redirect URLs for local and deployed environments.
4. Create private storage buckets for CVs and application documents with user-scoped policies before enabling uploads.

No Supabase project credentials are committed to this repository.
