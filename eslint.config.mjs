import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const ignored = {
  ignores: [
    ".next/**",
    "build/**",
    "node_modules/**",
    "next-env.d.ts",
    "coverage/**",
    "proof/**/work/**",
  ],
};

const eslintConfig = [ignored, ...nextVitals, ...nextTypescript];

export default eslintConfig;
