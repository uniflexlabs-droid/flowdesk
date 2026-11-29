# U00 — Repo, instructions and docs

**Goal:** The instruction layer is in place, so every later session starts from files, not memory.
**Read first:** mvp-plan §0, §1, §0.6 and unit U00; `docs/how-we-build.md` Parts 2–4.

**Build:**
- Align the plan with the repo: layout, routes, table names (ADR-0007), tests against DEV (ADR-0008), design source.
- Rewrite `CLAUDE.md` (under 150 lines, line 1 `@AGENTS.md`): what FlowDesk is, stack, commands, folder map, hard rules 1–11 (+ server-action rule), how to work, how to talk, UI rules.
- `docs/STATE.md` (under 60 lines) with §0.6 as the starting point.
- ADRs in `docs/decisions/`: 0001 stack, 0002 modular monolith, 0003 tenant isolation, 0004 money and tax, 0005 auth, 0006 MVP scope, 0007 identity names, 0008 tests against DEV.
- Skills: `.claude/skills/build-slice/SKILL.md`, `.claude/skills/new-migration/SKILL.md`.
- `.claude/settings.json`: deny reading `.env` secret files; PreToolUse hook `.claude/hooks/protect-migrations.mjs` blocking edits to migrations on `main`.
- `.mcp.json`: Supabase MCP for the DEV project, read-only.

**Already done before this work order:** repo `uniflexlabs-droid/flowdesk`, scaffold with `AGENTS.md`, Supabase agent skills, product docs in `docs/product/`, `project-doc.md` scope aligned.

**Hard constraints:** no app code or migration changes. No commit, push or GitHub settings change without the founder's go.

**Not in this prompt:** branch protection (needs CI from U01 and the founder's go; Q-03), `.claude/rules/` (added as conventions settle), `docs/domains/` (written per module).

**Acceptance:**
- U00-AC-01 All files above exist; `CLAUDE.md` is under 150 lines and starts with `@AGENTS.md`.
- U00-AC-02 A fresh session asked "what's next?" names U01 from `STATE.md` (manual).
- U00-AC-03 Editing a committed migration through Claude Code is blocked by the hook.

**Tests to write and run:** pipe-test the hook against a migration on `main`, a new migration and a non-migration file; validate `settings.json` and `.mcp.json` as JSON; `pnpm typecheck && pnpm lint && pnpm test` to confirm nothing else changed.

**Report back:** files changed · test results · deviations · follow-ups.
