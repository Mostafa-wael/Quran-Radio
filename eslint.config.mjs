import tseslint from "typescript-eslint";

// Same rules as the old .eslintrc.json, ported to the flat config format.
export default tseslint.config({
  files: ["src/**/*.ts"],
  languageOptions: { parser: tseslint.parser },
  plugins: { "@typescript-eslint": tseslint.plugin },
  rules: {
    "@typescript-eslint/naming-convention": "warn",
    curly: "warn",
    eqeqeq: "warn",
    "no-throw-literal": "warn",
  },
});
