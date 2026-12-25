import react from "eslint-plugin-react";
export default [
  {
    files: ["src/**/*.jsx"],
    plugins: { react },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      "react/jsx-uses-vars": "error",
      "react/jsx-no-undef": "error",
      "no-unused-vars": "error",
      "no-dupe-keys": "error",
    },
  },
];
