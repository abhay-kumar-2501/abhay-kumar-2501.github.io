import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import * as espree from "espree";
import globals from "globals";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Plain browser scripts served as-is from public/ (theme.js, record-redirect.js: the frame guards and the theme
  // before first paint). ES5 classic scripts, not modules, not bundled: lint them as such, with only the browser
  // globals they use. espree (not the TypeScript parser) so ecmaVersion 5 is enforced (`let`, arrows, ... are parse
  // errors). The globals eslint-config-next declares (browser and node) are switched off, leaving only the three
  // these scripts use.
  {
    files: ["public/**/*.js"],
    languageOptions: {
      parser: espree,
      ecmaVersion: 5,
      sourceType: "script",
      // eslint-config-next's Babel parserOptions (sourceType "module", ...) would otherwise carry over to espree.
      parserOptions: { ecmaVersion: 5, sourceType: "script" },
      globals: {
        ...Object.fromEntries(Object.keys({ ...globals.browser, ...globals.node }).map((name) => [name, "off"])),
        window: "readonly",
        document: "readonly",
        localStorage: "readonly",
      },
    },
    rules: {
      "no-undef": "error",
      "no-var": "off",
      "prefer-const": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "no-unused-vars": ["error", { caughtErrors: "none" }],
    },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
