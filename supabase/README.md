# Supabase files

| Path | What it holds |
| --- | --- |
| `migrations/` | Database schema changes, in order. Add a new file for each change; do not edit one that has been applied |
| `functions/sync-employer-jobs/` | The Edge Function that imports job listings |
| `config.toml` | Settings for the Supabase CLI |

Career Journey already has its own Supabase project. For local settings, sign-in and hosting, see [Supabase setup](../docs/SUPABASE_SETUP.md). To deploy the Edge Function, see [employer board setup](../docs/ATS_BOARD_SETUP.md#deploy-the-edge-function).

Never use Feno's project, and never commit keys to this repository.
