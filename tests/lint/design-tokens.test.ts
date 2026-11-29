import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

// DS-01 and DESIGN.md 1.7 as a test, so CI catches them: no hex colours, no
// stock Tailwind greys and no dark-mode classes in components or pages.
// Colours live in app/globals.css only.

const root = fileURLToPath(new URL("../..", import.meta.url))

// Installed but not yet used; restyled in the unit that first uses them
// (docs/specs/U02a-tokens-fonts-primitives.md, deviations).
const DEFERRED = new Set(["components/ui/calendar.tsx", "components/ui/chart.tsx", "components/ui/table.tsx"])

function tsxFiles(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(join(root, path)).isDirectory()) return tsxFiles(path)
    return path.endsWith(".tsx") && !path.endsWith(".test.tsx") ? [path.replaceAll("\\", "/")] : []
  })
}

const files = [...tsxFiles("app"), ...tsxFiles("components")].filter((file) => !DEFERRED.has(file))

const checks = [
  { name: "hex colour", pattern: /#[0-9a-fA-F]{3,8}\b/ },
  { name: "stock grey", pattern: /\b(zinc|slate|gray|neutral|stone)-\d{2,3}\b/ },
  { name: "dark: class", pattern: /\bdark:/ },
]

describe("design tokens (DS-01)", () => {
  it("finds files to check", () => {
    expect(files.length).toBeGreaterThan(20)
  })

  for (const check of checks) {
    it(`no ${check.name} in app/ or components/`, () => {
      const hits = files.flatMap((file) =>
        readFileSync(join(root, file), "utf8")
          .split("\n")
          .flatMap((line, index) =>
            check.pattern.test(line) ? [`${relative(root, join(root, file))}:${index + 1}  ${line.trim()}`] : []
          )
      )
      expect(hits).toEqual([])
    })
  }
})
