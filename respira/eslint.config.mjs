import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  {
    // Kode real-time 3D dan kanvas memang memutasi objek three.js di dalam loop frame (useFrame).
    // Itu pola resmi React Three Fiber, sehingga aturan imutabilitas React Compiler tidak berlaku di sini.
    // React Compiler sendiri tidak diaktifkan, jadi memoisasi manual tetap dipakai apa adanya.
    files: ["src/components/three/**", "src/components/labs/**"],
    rules: { "react-hooks/immutability": "off", "react-hooks/refs": "off", "react-hooks/purity": "off", "react-hooks/preserve-manual-memoization": "off" },
  },
  { files: ["**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } }, // skrip uji peramban berformat CommonJS
  { ignores: [".next/**", "out/**", "next-env.d.ts", "node_modules/**"] },
];
export default config;
