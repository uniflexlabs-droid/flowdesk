import { describe, expect, it } from "vitest"

import { firstName, greeting } from "./greeting"

const tz = "Asia/Kolkata"
// Kolkata is UTC+05:30, so 06:29 UTC is 11:59 there.
const at = (utc: string) => new Date(utc)

describe("greeting", () => {
  it.each([
    ["2026-12-07T06:29:00Z", "Good morning"], // 11:59
    ["2026-12-07T06:30:00Z", "Good afternoon"], // 12:00
    ["2026-12-07T11:29:00Z", "Good afternoon"], // 16:59
    ["2026-12-07T11:30:00Z", "Good evening"], // 17:00
    ["2026-12-06T18:30:00Z", "Good morning"], // 00:00 on the 7th
  ])("at %s says %s in the workspace's time zone", (utc, salutation) => {
    expect(greeting({ fullName: "Asha Rao", now: at(utc), tz }).title).toBe(`${salutation}, Asha`)
  })

  it("dates the line in the workspace's time zone, not UTC", () => {
    // 20:00 UTC on Sunday 6 December is 01:30 on Monday 7 December in Kolkata.
    expect(greeting({ fullName: null, now: at("2026-12-06T20:00:00Z"), tz }).dateLine).toBe("Monday, 7 December")
  })

  it("leaves the name out when there is none", () => {
    expect(greeting({ fullName: "  ", now: at("2026-12-07T04:00:00Z"), tz }).title).toBe("Good morning")
    expect(greeting({ fullName: null, now: at("2026-12-07T04:00:00Z"), tz }).title).toBe("Good morning")
  })
})

describe("firstName", () => {
  it("takes the first word", () => {
    expect(firstName("Asha  Rao")).toBe("Asha")
    expect(firstName(" Vikram ")).toBe("Vikram")
    expect(firstName("")).toBeNull()
    expect(firstName(null)).toBeNull()
  })
})
