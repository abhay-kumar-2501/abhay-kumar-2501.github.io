import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The old static site (still in the tree as the source of truth for page ports; removed later).
    "assets/**",
    "*.html",
    "work/**/*.html",
    // Plain browser script served as-is from public/ (ES5, runs before paint).
    "public/**",
  ]),
]);

export default eslintConfig;
