import { describe, expect, it } from "vitest"

import { parseSetPlanArgs } from "./admin-set-plan"

// EN-04: the beta plan script's command line. The database call itself is
// set_workspace_plan, tested in tests/rls/trial.test.ts through setTestPlan.

describe("parseSetPlanArgs", () => {
  it("defaults to an active plan and lowercases handle and key", () => {
    expect(parseSetPlanArgs(["Acme-Studio", "Studio"])).toEqual({
      handle: "acme-studio",
      planKey: "studio",
      status: "active",
      trialEndsAt: null,
    })
  })

  it("takes a trial end date as the end of that day in India", () => {
    expect(parseSetPlanArgs(["acme", "solo", "--status", "trialing", "--trial-ends", "2027-01-31"])).toMatchObject({
      status: "trialing",
      trialEndsAt: "2027-01-31T18:29:59.000Z",
    })
  })

  it("refuses missing or extra arguments, an unknown status, and a trial date without a trial", () => {
    expect(() => parseSetPlanArgs(["acme"])).toThrow(/Usage/)
    expect(() => parseSetPlanArgs(["acme", "solo", "extra"])).toThrow(/Usage/)
    expect(() => parseSetPlanArgs(["acme", "solo", "--status", "paused"])).toThrow(/--status/)
    expect(() => parseSetPlanArgs(["acme", "solo", "--trial-ends", "2027-01-31"])).toThrow(/trialing/)
    expect(() => parseSetPlanArgs(["acme", "solo", "--status", "trialing", "--trial-ends", "31/01/2027"])).toThrow(
      /date like/,
    )
  })
})
