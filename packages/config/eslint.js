import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/** ESLint flat config shared by the apps (apps/<name>/eslint.config.js). */
export default tseslint.config(
  { ignores: ["build/", ".react-router/", "node_modules/", ".wrangler/", "worker-configuration.d.ts"] },
  {
    files: ["**/*.{ts,tsx,js}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    plugins: { "react-hooks": reactHooks },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Whitelabel: UI colours come from theme tokens (app/app.css), never raw hex in class names.
    // Plain .ts files (e.g. Homeplan's 3D scene, with its own neutral material colours) are exempt.
    files: ["app/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/\\[#[0-9a-fA-F]{3,8}\\]|rgba\\(/]",
          message: "Use a theme token (app/app.css) instead of a hardcoded colour.",
        },
        {
          selector: "TemplateElement[value.raw=/\\[#[0-9a-fA-F]{3,8}\\]|rgba\\(/]",
          message: "Use a theme token (app/app.css) instead of a hardcoded colour.",
        },
      ],
    },
  },
);
