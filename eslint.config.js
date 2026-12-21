import eslint from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import node from "eslint-plugin-n";
import react from "@eslint-react/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";

export default defineConfig([
  {
    ignores: [
      "coverage/",
      "**/dist/",
      "build/",
      "src/mobile/.expo/",
      "src/mobile/android/",
      "src/mobile/ios/",
      "src/shared/types/",
      "src/mobile/expo-env.d.ts",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs,jsx}"],
    extends: [
      eslint.configs.recommended,
      node.configs["flat/recommended"],
      react.configs.recommended,
      react.configs["disable-conflict-eslint-plugin-react-hooks"],
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    // TypeScript API server (src/api/).
    files: ["src/api/**/*.ts"],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      node.configs["flat/recommended"],
    ],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
  },
  {
    // Both clients and the shared modules they import.
    files: ["src/{web,mobile,shared}/**/*.{ts,tsx}"],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      react.configs["recommended-typescript"],
      react.configs["disable-conflict-eslint-plugin-react-hooks"],
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
      },
    },
  },
  {
    files: ["src/web/vite.config.ts", "src/mobile/**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  // Each application can use shared code. Shared code stays independent.
  ...["api", "web", "mobile", "shared"].map((area) => {
    const siblings = ["api", "web", "mobile"].filter((name) => name !== area);
    return {
      files: [`src/${area}/**/*.{ts,tsx}`],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                regex: `^(?:\\.\\.?/)+(${siblings.join("|")})(?:/|$)`,
                message:
                  "Use src/shared for code needed by more than one application.",
              },
            ],
          },
        ],
      },
    };
  }),
  {
    files: ["scripts/**"],
    rules: {
      "n/no-unsupported-features/node-builtins": [
        "error",
        { ignores: ["fetch"] },
      ],
    },
  },
  eslintConfigPrettier,
]);
