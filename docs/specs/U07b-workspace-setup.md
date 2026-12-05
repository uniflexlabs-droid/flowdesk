# U07b: Workspace setup and resume

**Goal:** rebuild `/onboarding` to PG-01 §5 step 3: your name, workspace type (no default), workspace name (2–60), optional team size for Business, one idempotent create that makes the workspace and the Owner together and lands on the dashboard. Second of two prompts for U07; U07a is merged (PR #12).

**Read first:** mvp-plan unit U07, U06 (`create_workspace`, ID-01), §2.6, §2.9 (Result), §2.10 (analytics). PG-01 §5 step 3, §6 (SU-BR-04 to -08), §8 (creation failed, network lost), §10, §11 (SU-AC-04, -05, -06, -10, -11), §14 SU-AS-01. DESIGN.md (auth layout, segmented control). `app/onboarding/{page.tsx,actions.ts,_components/workspace-form.tsx}`, `lib/auth/schemas.ts`, `modules/identity/`, `supabase/migrations/20261203164300_u06_identity_data.sql` (`create_workspace`), `tests/rls/create-workspace.test.ts`, `tests/e2e/auth/sign-up.spec.ts`.

**Starting point:** the form has the type switch (defaults to Business) and one name field (2–80). No "Your name", no team size, no `workspace_created`. The action calls `create_workspace(p_name, p_kind)` directly from `app/onboarding/actions.ts`. `create_workspace` already takes `p_team_size_band` and `p_full_name`, is idempotent (advisory lock plus one-owner index) and checks the name at 2–80; `workspaces.name` has a 2–80 check.

**Build:**
- **`modules/identity`** (the action calls one use case, hard rule 12):
  - `schemas.ts`: `workspaceSetupSchema` = `fullName` (trimmed, 1–80), `kind` (`business` | `freelancer`, required, no default), `workspaceName` (trimmed, 2–60), `teamSizeBand` (`2-5` · `6-10` · `11-20` · `21-50` · `50+`, optional). A refine drops or refuses `teamSizeBand` for Freelancer. Copy: "Enter your name", "Choose Business or Freelancer", "Use 2 to 60 characters".
  - `domain/workspace-setup.ts`: `TEAM_SIZE_BANDS`, `defaultWorkspaceName(kind, fullName)` (Freelancer → the user's name, Business → empty).
  - `data/workspaces.ts`: `createWorkspaceRpc(supabase, input)` wrapping `create_workspace` with all four arguments.
  - `application/create-workspace.ts`: `createWorkspace(ctx, input) → Result<{ workspaceId }>`; maps `22023` to field errors, anything else to `INTERNAL` with the request ID (logged, Sentry later). Sends `workspace_created` (`kind`, `teamSizeBand` if given; IDs only) only when the call made a new workspace, not on an idempotent repeat.
  - `index.ts` exports the schema, the use case and the domain helpers.
- **`app/onboarding/actions.ts`**: session → Zod parse → use case → `redirect` to the dashboard with the existing `workspace-ready` notice. No user ID, role or workspace ID is read from the request (SU-AC-10).
- **`/onboarding` form** (`workspace-form.tsx`):
  - Your name, prefilled from `profiles.full_name` or Google's `full_name` / `name` claim.
  - Business / Freelancer as the segmented control with **no option chosen** at first, the two PG-01 descriptions under it, and the note "Freelancers can switch to Business later."
  - Workspace name: when Freelancer is chosen and the field is untouched, it fills with Your name; Business leaves it empty.
  - Team size, Business only, skippable: a single-choice row of five. The segmented control goes from 2–4 options to 2–5 (one-line type and `grid-cols-5` change; gallery gets a five-option example). Choosing Freelancer clears it.
  - Failure copy from PG-01 §8: "We couldn't create your workspace. Nothing was saved — try again." Inputs kept. Create button disabled while pending (double click).
- **Resume (SU-BR-07):** already true after U07a (no membership → `/onboarding`); `/onboarding` still sends members to `/dashboard` and signed-out people to sign in. Tests cover it end to end.
- **Migration `u07_workspace_name_60`** (see decision 1): `create_workspace` checks the name at 2–60; `workspaces.name` gets a 2–60 check added `not valid`, so existing rows are untouched and new writes are held to 60.
- Remove `workspaceSchema`, `workspaceName` and the old workspace messages from `lib/auth/schemas.ts` once nothing uses them.

**Rules to enforce:** SU-BR-04, -05, -06, -07, -08. PG-01 §8 rows: creation failed, network lost mid-submit. PG-01 §9 (IDs only in analytics).

**Hard constraints:** CLAUDE.md rules 1–2 (user-scoped client; `create_workspace` is the only write path), 4 (setup rules in `domain/` and `schemas.ts` once), 5 (`app/` imports `modules/identity` through `index.ts`), 6 (new migration, nothing edited), 7, 11 (no new dependency), 12. DESIGN.md: tokens only, no emoji, sentence case. `new-migration` skill for the migration.

**Decisions to approve:**
1. **Workspace name limit 60 in the database too.** PG-01 says 2–60; the database allows 80. Recommended: one migration narrowing `create_workspace` and adding a `not valid` 60 check on `workspaces.name` (no data changed). Alternative: Zod only, database stays at 80 (two rules for one fact).
2. **Time zone stays `Asia/Kolkata`** (the column default), not taken from the browser (SU-AS-01). India only, and `create_workspace` has no time-zone argument; editable in Settings (U12). Recorded as a deviation.
3. **Team size uses the segmented control widened to five options**, not a new component.
4. **Landing stays `/dashboard`** (the placeholder) until U09 moves it to `/w/<handle>/dashboard`. The "first-run" dashboard is U09/U39.

**Not in this prompt:** the `/w/[handle]` dashboard and its first-run checklist (U09). `resolveLanding` in `post-auth.ts` (U08b). Freelancer → Business conversion (U12). Workspace time zone from the browser. Terms and Privacy pages. Google sign-up (manual).

**Acceptance:** SU-AC-04, SU-AC-05, SU-AC-06, SU-AC-07 (end to end through setup), SU-AC-10, SU-AC-11. Closes U07 with U07a.

**Tests to write and run:**
- Unit `modules/identity/schemas.test.ts`: name 1–80 trimmed; type required; workspace name 2–60 trimmed (61 refused); team size only for Business, any of the five, or none; extra keys (`role`, `workspaceId`, `userId`) ignored.
- Unit `modules/identity/domain/workspace-setup.test.ts`: default workspace name per type.
- Component `workspace-form.test.tsx`: no type chosen at first; team size hidden for Freelancer and shown for Business; Freelancer fills the workspace name from Your name when untouched.
- Integration `modules/identity/application/create-workspace.int.test.ts` (DEV): creates one workspace + Owner with name, team size and full name saved; a second call returns the same workspace and sends no second `workspace_created`; 61-character name → field error.
- Database `tests/rls/create-workspace.test.ts`: name over 60 refused; 60 accepted; existing cases still pass.
- End-to-end `tests/e2e/auth/onboarding.spec.ts`: password sign-up (`generateLink`) → setup → dashboard, then exactly one workspace and one Owner membership (SU-AC-05); submit blocked without name, type or valid workspace name (SU-AC-04); double-click Create → one workspace (SU-AC-06); team size only for Business, skippable, saved when given (SU-AC-11); confirm, sign out, sign in → setup, then finish (SU-AC-07); axe; 360 px.
- Manual: Google sign-up prefills Your name (provider off; not run until it's on).

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/auth

**Report back:** files changed · migration added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

## As built

- Decisions 1–4 approved as recommended (founder, 2026-12-05).
- **Module surface split (founder, 2026-12-05):** the client form needs the schema from `modules/identity`, and exporting the use case from the same `index.ts` pulled `lib/analytics` (`server-only`, `posthog-node`) into the browser bundle, failing `pnpm build`. `index.ts` now exports browser-safe code only (domain rules, schemas, types); `server.ts` (`import "server-only"`) exports use cases. Lint enforces both (`eslint.config.mjs`, `tests/lint/boundaries.test.ts`); mvp-plan §2.3–§2.4 and CLAUDE.md rule 5 updated.
- The use case's "made a new workspace" check is a membership lookup before `create_workspace`. Two calls racing past it still make one workspace (advisory lock), but could each send `workspace_created`; the Create button is disabled while pending. Analytics only.
- A team size on a Freelancer is refused by the schema (not silently dropped); choosing Freelancer clears it in the form.
- `SegmentedControl`: 2–5 options, `value` may be `null`, optional `invalid` / `describedBy`. Fixed in passing: hovering the chosen option turned its text ink on ink (`hover:not-data-checked:text-ink`).
- Server action keeps the auth forms' `ActionResult` shape (as U07a), mapped from the use case's `Result`.
