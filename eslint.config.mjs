import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";

// Layer rules from mvp-plan §2.4. tests/lint/boundaries.test.ts proves they fire.
const boundaryRules = {
  plugins: { boundaries },
  settings: {
    "boundaries/elements": [
      { type: "module", pattern: "modules/*", capture: ["name"] },
      { type: "lib", pattern: "lib" },
      { type: "components", pattern: "components" },
      { type: "app", pattern: "app" },
    ],
    "boundaries/legacy-templates": false,
    "import/resolver": { typescript: { alwaysTryTypes: true } },
  },
  rules: {
    "boundaries/dependencies": [
      "error",
      {
        default: "allow",
        policies: [
          {
            disallow: {
              from: { element: { type: "module" } },
              to: { element: { type: "module", fileInternalPath: "!index.ts" } },
              // Imports within one module have relationship "internal"; between modules it is null.
              dependency: { relationship: { to: null } },
            },
            message: "Import another module only through its index.ts.",
          },
          {
            disallow: {
              from: { element: { type: "app" } },
              to: { element: { type: "module", fileInternalPath: "!(index.ts|components/**)" } },
            },
            message: "Routes import a module's index.ts or components/ only.",
          },
          {
            disallow: {
              from: { element: { type: "lib" } },
              to: { element: { type: "module" } },
            },
            message: "lib/ never imports from modules/.",
          },
        ],
      },
    ],
  },
};

// EM-01: app code never calls Resend directly; only the adapter imports it.
// Flat config replaces a rule's options per file, so the two blocks below that
// also set no-restricted-imports repeat this path.
const resendImport = {
  name: "resend",
  message: "Send email through lib/email (sendEmail or getEmailSender), never Resend directly (EM-01).",
};

const resendRules = {
  files: ["**/*.{ts,tsx,js,mjs}"],
  ignores: ["lib/email/resend.ts"],
  rules: {
    "no-restricted-imports": ["error", { paths: [resendImport] }],
  },
};

// domain/ is pure: only other domain/ code, lib/money and lib/dates.
const domainRules = {
  files: ["**/modules/*/domain/**"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        paths: [resendImport],
        patterns: [
          {
            group: ["next", "next/*", "react", "react/*", "react-dom", "@supabase/*"],
            message: "domain/ never imports Next.js, React or Supabase.",
          },
          {
            regex: "^@/lib/(?!money$|dates$)",
            message: "domain/ imports only lib/money and lib/dates from lib/.",
          },
          {
            regex:
              "^@/(app|components)/|^@/modules/[^/]+/(application|data|components|jobs|actions|schemas)|^(\\.\\.?/)+(application|data|components|jobs|actions|schemas)(/|$)",
            message: "domain/ imports only domain/ code.",
          },
        ],
      },
    ],
  },
};

// The secret-key client bypasses RLS (mvp-plan §2.6): never in UI code.
// Jobs, webhooks, test setup and named trusted flows import it directly.
const adminClientRules = {
  files: ["**/components/**", "**/app/**/page.tsx", "**/app/**/layout.tsx"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        paths: [
          resendImport,
          {
            name: "@/lib/admin",
            message: "The secret-key client is for jobs, webhooks, test setup and named trusted flows only (mvp-plan §2.6).",
          },
        ],
      },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  boundaryRules,
  resendRules,
  domainRules,
  adminClientRules,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    // Linted on purpose by tests/lint/boundaries.test.ts, never by pnpm lint.
    "tests/lint/fixtures/**",
  ]),
]);

export default eslintConfig;
