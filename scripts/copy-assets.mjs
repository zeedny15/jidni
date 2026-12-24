// Copies pdf.js runtime assets (worker, CMaps, fonts, decoders) into public/ so
// the reader works offline and never depends on a CDN.
import { cp, mkdir, access } from "node:fs/promises";
import path from "node:path";

const from = path.join("node_modules", "pdfjs-dist");
const to = path.join("public", "pdfjs");

try {
  await access(from);
} catch {
  process.exit(0);
}
await mkdir(to, { recursive: true });
await cp(path.join(from, "build", "pdf.worker.min.mjs"), path.join(to, "pdf.worker.min.mjs"));
for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await cp(path.join(from, dir), path.join(to, dir), { recursive: true }).catch(() => {});
}
console.log("JARVIS: pdf.js assets ready in public/pdfjs");
