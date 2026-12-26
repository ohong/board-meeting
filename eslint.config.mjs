import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated Eve/Nitro bundles and test artifacts:
    ".eve/**",
    ".output/**",
    "coverage/**",
    // Independent subprojects with their own tooling and dependencies:
    "site/**",
    "teaser-video/**",
    "exports/**",
  ]),
]);

export default eslintConfig;
