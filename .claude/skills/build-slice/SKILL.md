---
name: build-slice
description: Run one FlowDesk build unit (or sub-prompt) from docs/implementation/mvp-plan.md end to end - orient from STATE.md, check blocking decisions, draft the work order in docs/specs/, build, verify, update docs and STATE.md, stop. Use when asked "what's next?", to start or continue a unit (U00-U47), or to draft a unit's work order.
---

# Build one slice

The loop is defined in `docs/implementation/mvp-plan.md` §0.2 and the template in §0.4. This skill is the checklist; when they disagree, the plan wins.

## 1. Orient

- Read mvp-plan §0 and §1 (`sed -n '/^## 0\./,/^## 2\./p' docs/implementation/mvp-plan.md`), then `docs/STATE.md` and `git log -5 --oneline`.
- The next unit is the first in §6.1 whose status in `STATE.md` isn't *Done* and whose dependencies are all *Done*. A unit marked *Partly built* counts as not Done: its work order covers the gap between §0.6 and the unit.
- Say which unit and why before doing anything else.

## 2. Check decisions

- Read only the unit: `grep -n '^### U17 ' docs/implementation/mvp-plan.md`, then up to the next `### U`.
- A decision marked **blocking** without an answer in `STATE.md` (decisions or open questions) means stop and ask one question, with a recommendation.
- Non-blocking assumptions (§1.7) are followed as written.

## 3. Draft the work order

- Write `docs/specs/<id>-<short-name>.md` (e.g. `U17a-projects-data.md`) with the §0.4 template: Goal · Read first · Build · Rules to enforce · Hard constraints · Not in this prompt · Acceptance · Tests to write and run · Done when these pass · Report back.
- Size: one module, at most one migration, about 20 files. Bigger means split (a data and rules, b screens) and record the split in `STATE.md`.
- Cite plan, PG-01/PG-02 and pricing sections by number; don't paste them.
- Show it to the founder and wait for "go", unless `STATE.md` says work orders may run without review.

## 4. Build

- Only what the work order says. No scaffolding for later units.
- Database work: load the `supabase` and `supabase-postgres-best-practices` skills, and follow the `new-migration` skill.
- UI work: read `DESIGN.md` first.

## 5. Verify

Run and report each, as passed / failed / not run (with the reason):

```
pnpm typecheck && pnpm lint && pnpm test && pnpm db:test
```

Plus `pnpm test:e2e -- tests/e2e/<module>` once Playwright exists (U01) and the work order has screens, and a runtime check with `pnpm dev` or the `run` skill. Never call a test passing that didn't run.

## 6. Update

- Every doc the work made untrue (mvp-plan §5.7, how-we-build §3.1): the plan, specs, `docs/domains/<module>.md`, ADRs, `README.md`, `.env.example`.
- `docs/STATE.md`: unit status, last verified state, next unit, new open questions.
- Commit only when the founder asks, as `<id>: <short title>` on a branch, then open a PR.

## 7. Stop

One work order per session. Tell the founder to clear the session before the next one.
