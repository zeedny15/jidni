import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  ...next,
  ...typescript,
  { ignores: [".next/**", "node_modules/**", "public/**", "data/**", "drizzle/**", "next-env.d.ts"] },
  // Signing in and out loads the page anew on purpose: nothing of the earlier session may stay in memory.
  { rules: { "@next/next/no-location-assign-relative-destination": "off" } },
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }] } },
];

export default config;
