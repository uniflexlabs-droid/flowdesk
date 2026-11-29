# How we build FlowDesk with Claude Code

| | |
|---|---|
| **Status** | Draft — review required |
| **Purpose** | How the repo's instruction files, docs, skills and tools fit together, so every Claude Code session starts with the right context and the docs never fall behind the code |
| **Reference studied** | `adrianhajdin/cartograph` (Next.js 16 + Supabase, built phase by phase with Claude Code, Sep–Oct 2026) |
| **Last updated** | 2026-11-29 (updated to the repo layout: no `src/`, `DESIGN.md`, `mvp-plan.md`) |

The build loop itself (orient → prompt → build → verify → update → stop) is defined once, in `docs/implementation/mvp-plan.md` §0. This file explains the structure around it.

---

## Part 1 — What we took from Cartograph

### 1.1 Its files and their jobs

| Layer | File | Job | Loaded |
|---|---|---|---|
| Rules | `CLAUDE.md` (122 lines) | Stack, how we work, how to talk, code-layout rules, "things not to do" | Every session |
| Framework | `AGENTS.md` | Next.js 16's own agent block: read the docs in `node_modules/next/dist/docs/` | Only if `CLAUDE.md` imports it |
| Reasons | `docs/project-doc.md` | What the product is, every decision with its reasoning, scope, risks, ship criteria | On demand, one section at a time |
| Work orders | `docs/specs/phase-NN.md` | Goal / Build / Constraints / Acceptance / Not in this phase | When that phase starts |
| Vendor know-how | `.agents/skills/supabase*` via `npx skills add supabase/agent-skills`, pinned in `skills-lock.json`, linked into `.claude/skills/` | How Supabase works today; tells Claude to check Supabase's changelog | When the task matches |
| Tools | `.mcp.json` | Supabase MCP server | When needed |
| State | git history | One commit per phase | Fresh session reads specs + `git log` |

### 1.2 Why it stays inside the context window

- **The only file loaded every time is small and holds rules, not reasons.**
- **Each phase narrows the work**, including what *not* to build yet.
- **State lives in files and git, not in chat.**
- **Fast-moving knowledge is fetched fresh** (vendor skills, framework docs shipped with the installed version).
- **Reset rather than patch.** If a phase comes out wrong, roll back and fix the spec.

### 1.3 Gaps we don't copy

| Gap in Cartograph | FlowDesk fix |
|---|---|
| Its final `CLAUDE.md` dropped the `@AGENTS.md` import, so the Next.js 16 warning never reached Claude | Line 1 of `CLAUDE.md` is `@AGENTS.md` |
| No automated tests | Tests per unit, including cross-tenant tests for every table (mvp-plan §5) |
| One project document for everything | Split by purpose (Part 2) |
| Rules are prose only | Rules that must never break also get a hook or CI check (§2.4) |
| No progress file | `docs/STATE.md` |

---

## Part 2 — The FlowDesk version

### 2.1 Folder structure (instruction and docs layer)

The application code layout is in mvp-plan §2.3. This is the part that keeps Claude in context.

```
flowdesk/
├─ CLAUDE.md                     rules, every session (<150 lines). Line 1: @AGENTS.md
├─ AGENTS.md                     owned by Next.js. Don't edit
├─ DESIGN.md                     the design system: tokens, components, styleguide checklist
├─ .mcp.json                     Supabase MCP, DEV/staging only, read-only
├─ skills-lock.json              pins vendor skill versions
├─ .agents/skills/               vendor skills (installed, never hand-edited)
├─ .claude/
│   ├─ settings.json             hooks and permissions (enforced, not advisory)
│   ├─ skills/
│   │   ├─ supabase*             links to .agents/skills
│   │   ├─ build-slice/SKILL.md  our own: points to mvp-plan §0.2–§0.4
│   │   └─ new-migration/SKILL.md our own: mvp-plan §3.1, §3.2, §5.3 as a checklist
│   └─ rules/                    path-scoped rules, loaded only when matching files are touched
│       ├─ database.md           paths: supabase/**
│       ├─ server.md             paths: modules/**/actions.ts, modules/**/application/**, app/**/route.ts
│       ├─ ui.md                 paths: components/**, app/**/*.tsx  (points to DESIGN.md)
│       └─ tests.md              paths: **/*.test.ts, tests/**
├─ docs/
│   ├─ STATE.md                  where we are (<60 lines). Updated every prompt
│   ├─ how-we-build.md           this file
│   ├─ implementation/mvp-plan.md the build plan: architecture, data model, units (authoritative)
│   ├─ product/
│   │   ├─ project-doc.md        vision, audience, scope, reasons
│   │   ├─ pricing-and-entitlements.md
│   │   └─ pages/                PG-01, PG-02 … behaviour specs per page
│   ├─ domains/<module>.md       rules and ownership per module, written as modules are built
│   ├─ decisions/ADR-NNNN-*.md   one decision per file; superseded, never rewritten
│   ├─ specs/U17a-*.md           work orders drafted from mvp-plan units
│   ├─ design/                   the design prototype
│   └─ prompts/                  earlier work orders (kept for history)
└─ supabase/
    └─ migrations/               schema history; never edit one that has reached main
                                 (database tests are Vitest, in tests/rls/, against DEV)
```

### 2.2 What goes where

**Put each instruction where it loads only when it's needed.**

| Kind of content | Goes in | Loaded |
|---|---|---|
| True in every session: stack, commands, folder map, hard rules, how to talk | `CLAUDE.md` | Always |
| True only for some files: SQL conventions, UI token rules, test patterns | `.claude/rules/*.md` with `paths:` | When Claude reads or edits a matching file |
| How the UI looks and which components exist | `DESIGN.md` | Through `.claude/rules/ui.md` |
| A multi-step procedure | `.claude/skills/<name>/SKILL.md` | When the task matches, or when called by name |
| How a vendor's product works today | Vendor skill, framework docs | When relevant; fetched fresh |
| Architecture, data model, build order, what each unit must do | `docs/implementation/mvp-plan.md` | §0–§1 every session; the rest by section |
| Why a product decision was made | `docs/product/project-doc.md`, `docs/decisions/` | When Claude needs the reasoning |
| What a page must do in detail | `docs/product/pages/` | Through the unit that cites it |
| What to build right now | `docs/specs/U17a-*.md` | At the start of the prompt |
| Where we are | `docs/STATE.md` + git log | At the start of every session |
| Exact column lists and types | The migrations and `lib/database.types.ts` | Never duplicated by hand in docs |

Keep `CLAUDE.md` under 150 lines (mvp-plan U00). Imports (`@file`) don't save context: an imported file loads with the file that imports it.

### 2.3 One source of truth per subject

| Subject | Authoritative file | Others only link to it |
|---|---|---|
| Build loop, prompt template, sizing | mvp-plan §0 | `build-slice` skill, this file |
| Stack, folder layout, layers | mvp-plan §2 | `CLAUDE.md` (short summary), ADR-0001/0002 |
| Data conventions and security patterns | mvp-plan §3 | `new-migration` skill, `.claude/rules/database.md` |
| Tokens and components | `DESIGN.md` (values), mvp-plan §4 (which unit builds what) | `.claude/rules/ui.md` |
| Plans, limits, feature keys | `pricing-and-entitlements.md` | mvp-plan U10 |
| Page behaviour | `docs/product/pages/PG-xx` | mvp-plan units |
| Progress | `docs/STATE.md` | — |

When two files disagree, fix the authoritative one and make the other point to it. Don't keep two descriptions alive.

### 2.4 Rules that are enforced, not just written down

| Rule | Enforced by |
|---|---|
| Every table has `workspace_id` and row-level security enabled | Test in `tests/rls/` (`pnpm db:test`) that fails if any `public` table lacks RLS (U04) |
| One workspace can't read another's data | Cross-tenant tests in `tests/rls/`, against DEV, in CI |
| Applied migrations are never edited | Hook in `.claude/settings.json` blocking edits to migrations already on `main`; CI check |
| Secrets never read or printed | `.claude/settings.json` denies reading `.env*` |
| Modules import each other only through their public entry point | Boundary lint rule in CI (U01) |
| No plan names in code | Grep check in CI (U10) |
| Types, lint, tests and build pass before merge | CI on every PR; branch protection on `main` |

---

## Part 3 — Keeping it up to date

### 3.1 When X changes, update Y in the same commit

| Change | Update |
|---|---|
| New or changed table | Migration + database tests + `docs/domains/<module>.md` (rules and ownership, not columns) + `pnpm db:types` |
| Behaviour differs from a page spec or unit | Update the spec or ask first, then code. Never silently |
| A decision is made or reversed | New ADR; a reversed one is marked "Superseded by ADR-NNNN". Record it in `STATE.md` |
| New convention for one file type | `.claude/rules/<topic>.md` |
| New convention for everything | `CLAUDE.md`, only if it's truly always relevant |
| New component or token | `DESIGN.md` and the styleguide |
| New command, script or env variable | `README.md`, `.env.example` / `.env.test.example` |
| Prompt finished | `STATE.md`: unit status, last verified state, next prompt, open questions |
| The repo layout changes | mvp-plan §2.3 and `CLAUDE.md`'s folder map |
| A procedure has been repeated three times | Turn it into a skill |

### 3.2 Routine checks

| How often | Check | How |
|---|---|---|
| Every session | Orient from files, not memory | `STATE.md` + `git log` + the spec |
| Every few units | Instruction audit: contradictions, stale rules, oversized files | Claude Code's `/doctor prompt-audit` |
| Monthly | Vendor skills | `npx skills update`, review the changelog, commit the lock file |
| On every Next.js or Supabase upgrade | Framework docs and skill notes | Read `node_modules/next/dist/docs/`; the Supabase skill checks the changelog |
| End of each phase | Docs match the code | Ask Claude to compare the docs against the code and list anything untrue; fix in one commit |

### 3.3 Context hygiene

- **One prompt per session.** Clear the session between prompts; the files carry everything forward.
- **Never paste docs into prompts.** Name the file and section.
- **Short specs, linked sources.** A work order cites plan and page-spec sections instead of copying them.

### 3.4 This chat vs the repo

The repo is the source of truth. Planning can continue in chat (page specs, pricing, decisions), and each approved document goes into the repo before the unit that needs it.

---

## Part 4 — Setup status

| Step | Status |
|---|---|
| `create-next-app` on Next.js 16 with its `AGENTS.md` | Done |
| Supabase agent skills and lock file | Done |
| `CLAUDE.md` importing `@AGENTS.md`; `DESIGN.md` | Done (`CLAUDE.md` aligned in U00) |
| `.mcp.json` (Supabase MCP, DEV, read-only) | Done (U00) |
| `docs/STATE.md`, ADRs 0001–0008, `build-slice` and `new-migration` skills, `.claude/settings.json` hook and `.env` deny | Done (U00) |
| Planning docs copied into `docs/product/` | Done |
| `.claude/rules/` files | Added as each convention is settled; not written ahead of time |
| CI from the first PR; branch protection on `main` | U01 (STATE Q-03) |
