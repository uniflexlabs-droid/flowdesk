import AxeBuilder from "@axe-core/playwright"
import { expect, type Page } from "@playwright/test"

/** Every spec ends with this: serious or critical issues fail the test (§5.5). */
export async function expectNoSeriousA11yIssues(page: Page) {
  // Pages fade in (AuthShell's animate-in). Measured mid-fade, text is lighter
  // than its final colour and fails color-contrast, so let finite animations end
  // first. Infinite ones (spinners) never finish and are left alone.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => animation.playState !== "running" || animation.effect?.getTiming().iterations === Infinity),
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  const serious = violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map(
      (violation) =>
        `${violation.id}: ${violation.help} (${violation.nodes.length} nodes: ${violation.nodes
          .slice(0, 3)
          .map((node) => node.target.join(" "))
          .join(", ")})`,
    )
  expect(serious, "serious or critical accessibility issues").toEqual([])
}
