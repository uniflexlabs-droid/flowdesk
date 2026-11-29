# ADR-0007: Identity table and column names

**Status:** Accepted · 2026-11-29

## Context

The first migration (`20261125182346_identity_and_workspaces.sql`) was written before the plan and named the membership table `workspace_members` and the workspace type column `kind`. The plan's draft said `memberships` and `type`.

## Decision

Keep the migration's names everywhere: `workspace_members` (role enum `workspace_role`), `workspaces.kind` (enum `workspace_kind`: `business`, `freelancer`). The plan and specs use them.

## Why

- They're already live in DEV with policies, `private.is_workspace_member`, `create_workspace(p_kind)`, generated types, app code and tests. Renaming costs a migration and rewrites with no change in behaviour.
- `workspace_members` says what the rows are and fits the `workspace_id` convention.
- `kind` avoids `type`, a keyword in TypeScript and SQL.

## Consequences

New identity tables follow the plan's names (`invitations`, `workspace_handle_history`, `reserved_handles`).
