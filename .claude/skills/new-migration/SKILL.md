---
name: new-migration
description: Checklist for writing a FlowDesk Supabase migration and its database tests - tenant column, RLS in the same migration, policy pattern, trusted functions, and the actor matrix in tests/rls. Use for every new table, column, policy, trigger or database function.
---

# New migration

Sources: mvp-plan §3.1 (conventions), §3.2 (tenant isolation), §5.3 (test matrix), ADR-0003, ADR-0007, ADR-0008. Load the `supabase` and `supabase-postgres-best-practices` skills first.

## Before writing

- [ ] One migration per work order. Create it with `supabase migration new <snake_name>`; never edit one already on `main` (a hook blocks it).
- [ ] Never create or change schema in the dashboard.
- [ ] If the change would alter or delete data from an earlier unit, or loosen a policy, stop and ask (mvp-plan §0.5).

## Each table

- [ ] `id uuid primary key default gen_random_uuid()`; plural `snake_case` name; foreign keys `<entity>_id`.
- [ ] `workspace_id uuid not null references public.workspaces (id) on delete cascade` (recorded exceptions: `profiles`, ADR-0003; `rate_limits`, U04; `private.reserved_handles`, U06; the plan catalogue in `private`, U10; `india_states`, U12; any other needs the founder's approval).
- [ ] Parents get `unique (id, workspace_id)`; children reference `(parent_id, workspace_id)` so a row can't point across workspaces.
- [ ] `client_id` on every record a client can see, set once.
- [ ] `created_at`, `updated_at` (shared trigger), `created_by`.
- [ ] Status columns are `text` with a `check`, not enums. Existing enums (`workspace_kind`, `workspace_role`) stay (ADR-0007).
- [ ] Money `_paise bigint`, rates `_bp integer`, quantities `quantity_milli bigint`.
- [ ] Indexes on every foreign key and on `workspace_id` plus the main filter columns.
- [ ] `alter table … enable row level security` in this migration, then the policies, chosen from the §3.2 patterns (manager-only, staff by project, client-visible document or work, personal, trusted-function only).
- [ ] Locked rows (issued, signed, voided) reject content updates through a trigger.
- [ ] Cached totals only through triggers.
- [ ] Comments say *why*, not what.

## Functions

- [ ] Helpers live in the existing `private` schema (not exposed through the API), `security definer`, `stable`, `set search_path = ''` (Q-02). Functions the app or tests call through the API go in `public` with execute revoked from `public, anon, authenticated, service_role` and granted only to the role that needs it (Supabase's default privileges grant new objects in `public` to all three).
- [ ] Trusted functions check the caller's role, validate every argument, raise clear error codes, and are idempotent where the unit says so.
- [ ] `revoke execute … from public, anon`; grant only to the roles that need it.
- [ ] Views use `security_invoker = true`.

## Tests (tests/rls, Vitest, against DEV)

- [ ] Apply to DEV: `supabase db push`, then `pnpm db:types`.
- [ ] Copy `tests/rls/_template.test.ts` for each new table; actors come from `actors()` in `tests/rls/helpers.ts`, fixtures from `tests/fixtures/factories.ts`.
- [ ] Every actor in mvp-plan §5.3 (anonymous, outsider, owner, admin, member on and off the project, client A, client B) tries select, insert, update and delete, and the result is asserted.
- [ ] Trusted functions: allowed roles, refused roles, bad input, run twice.
- [ ] Queries under test use the publishable key as signed-in users; the secret key only creates fixtures.
- [ ] `pnpm db:test` passes, and the result is reported exactly.
- [ ] Update `docs/domains/<module>.md` (rules and ownership, not columns).
