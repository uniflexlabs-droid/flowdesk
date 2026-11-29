import AxeBuilder from "@axe-core/playwright"
import { expect, type Page } from "@playwright/test"

/** Every spec ends with this: serious or critical issues fail the test (§5.5). */
export async function expectNoSeriousA11yIssues(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  const serious = violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`)
  expect(serious, "serious or critical accessibility issues").toEqual([])
}
