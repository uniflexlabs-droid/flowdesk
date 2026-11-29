# ADR-0008: Tests run against the hosted DEV project

**Status:** Accepted · 2026-11-29

## Context

The plan's draft used local Supabase in Docker, pgTAP and a local mail catcher. The repo already runs cross-tenant tests in `tests/rls/` against the hosted DEV project, and the founder chose to keep that setup.

## Decision

- No local Supabase and no Docker. Database, integration and end-to-end tests run against DEV (Mumbai), the project `.env.local` points at.
- Database tests are Vitest in `tests/rls/` (`pnpm db:test`). Queries under test run as signed-in actors with the publishable key; the secret key only creates fixtures, against DEV only. No pgTAP (it needs Docker to run).
- Migrations reach DEV with `supabase db push` before their tests run.
- End-to-end tests get auth links and codes from Supabase's admin `generateLink`; app emails go to a capture adapter writing to `tests/.outbox/`. Real delivery is a manual check.

Recorded in the plan as A-16.

## Consequences

- DEV is shared by local runs and CI. Test records carry a run ID and are cleaned up; two branches with conflicting migrations can't be tested at the same time.
- DEV is never reset, so there is no `db:reset` and no `seed.sql`.
- Supabase preview branches are the way out if parallel branches become common; that would be a new ADR.
