import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "coverage", "test-results", "convex/_generated"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ["helper/*.js"],
    languageOptions: {
      globals: { chrome: "readonly", document: "readonly", fetch: "readonly", URL: "readonly" },
    },
  },
  { files: ["src/**/*.{ts,tsx}"], ...reactHooks.configs.flat.recommended },
);
