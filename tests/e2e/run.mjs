// npm run test:e2e            every suite, at the same time (after `npm run build`)
// npm run test:e2e studio     one suite
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./lib.mjs";

if (!process.env.JARVIS_E2E_STANDALONE && !existsSync(path.join(ROOT, ".next/BUILD_ID"))) {
  console.error("Belum ada hasil build. Jalankan: npm run build");
  process.exit(2);
}
const all = readdirSync(import.meta.dirname).filter((f) => f.endsWith(".suite.mjs"));
const chosen = process.argv.slice(2);
const files = chosen.length ? all.filter((f) => chosen.includes(f.split(".")[0])) : all;
const results = await Promise.all(
  files.map(
    (f) =>
      new Promise((resolve) => {
        const child = spawn(process.execPath, [path.join(import.meta.dirname, f)], { cwd: ROOT });
        let out = "";
        child.stdout.on("data", (d) => (out += d));
        child.stderr.on("data", (d) => (out += d));
        child.on("exit", (code) => {
          console.log(`${code ? "GAGAL" : "LULUS"} ${f}\n${out.trimEnd()}`);
          resolve(code);
        });
      }),
  ),
);
process.exit(results.some(Boolean) ? 1 : 0);
