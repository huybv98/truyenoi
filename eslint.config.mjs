import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // FE and BE stay separable (AGENTS.md "Kiến trúc"): UI talks to the server through /api/v1, pages through services.
  {
    files: ["src/components/**", "src/lib/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/server", "@/server/**"], message: "UI và src/lib không import code server: gọi /api/v1 qua apiFetch, hoặc để trang gọi service." }] }],
    },
  },
  {
    files: ["src/server/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/components", "@/components/**", "@/app", "@/app/**"], message: "Code server không import giao diện hay trang." }] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
