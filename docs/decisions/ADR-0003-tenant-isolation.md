# ADR-0003: Tenant isolation by database policy

**Status:** Accepted · 2026-11-29

## Context

One studio seeing another studio's data is the bug that ends the company. Filters in application code get forgotten.

## Decision

- Every tenant table has `workspace_id` and row-level security enabled, deny by default, with its policies, in the migration that creates it.
- Who can read or write a row is decided by the policy. Queries still filter by `workspace_id` for indexes and readability, but correctness never depends on the filter.
- App code uses the user-scoped Supabase client. The secret-key client is limited to jobs, webhooks, test fixtures and named trusted flows (mvp-plan §2.6).
- Writes that grant access (memberships, invitation acceptance, signatures, numbering) go only through `security definer` functions; those tables have no direct write policy.
- `profiles` is the one table without `workspace_id`: a person belongs to several workspaces. Its visibility is still limited to people who share a workspace.

## Consequences

- Every table gets the actor matrix in mvp-plan §5.3 as tests in `tests/rls/`, plus a test that fails if any `public` table has RLS disabled (U04).
- A policy is never loosened without asking (mvp-plan §0.5).
