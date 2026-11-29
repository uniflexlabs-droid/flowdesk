// Whether /styleguide is served (DESIGN.md 1.6). Never in production, except
// when STYLEGUIDE_ENABLED=true, which only the Playwright test server sets so
// end-to-end tests can scan the gallery from a production build.
export function isStyleguideEnabled(nodeEnv: string | undefined, flag: boolean): boolean {
  return nodeEnv !== "production" || flag
}
