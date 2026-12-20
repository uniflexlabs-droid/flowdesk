import { describe, expect, it } from "vitest"

import { findPlanNames, isChecked, planKeysFromSql } from "./check-plan-names"

// U10-AC-04: the CI check that keeps plan names out of code (PR-BR-03).

const KEYS = ["free", "solo", "studio", "agency"]

describe("planKeysFromSql", () => {
  it("reads the keys from the plans seed", () => {
    const sql = `insert into private.plans (key, name, sort_order, trial_for_kind, is_fallback) values
  ('free', 'Free', 1, null, true),
  ('solo', 'Solo', 2, 'freelancer', false);
insert into private.features (key, kind) values ('leads', 'flag');`
    expect(planKeysFromSql(sql)).toEqual(["free", "solo"])
  })
})

describe("isChecked", () => {
  it("covers app code and leaves tests, fixtures, migrations and scripts out", () => {
    expect(isChecked("modules/clients/application/create-client.ts")).toBe(true)
    expect(isChecked("app/w/[handle]/(studio)/layout.tsx")).toBe(true)
    expect(isChecked("modules/entitlements/domain/entitlements.test.ts")).toBe(false)
    expect(isChecked("tests/fixtures/factories.ts")).toBe(false)
    expect(isChecked("scripts/admin-set-plan.ts")).toBe(false)
    expect(isChecked("lib/database.types.ts")).toBe(false)
    expect(isChecked("README.md")).toBe(false)
  })
})

describe("findPlanNames", () => {
  it("flags a plan key as a quoted string in any quote style", () => {
    const source = [`if (plan.key === "studio") {}`, `const p = 'agency'`, "const q = `solo`"].join("\n")
    expect(findPlanNames("a.ts", source, KEYS).map((f) => f.line)).toEqual([1, 2, 3])
  })

  it("ignores route groups, display copy, longer strings, comments without quotes and allow-marked lines", () => {
    const source = [
      `import x from "@/app/w/[handle]/(studio)/layout"`,
      `const label = "Free"`,
      `const copy = "free during beta"`,
      `// the studio sidebar`,
      `if (status === "free") {} // plan-name-ok: subscription status`,
    ].join("\n")
    expect(findPlanNames("a.ts", source, KEYS)).toEqual([])
  })
})
