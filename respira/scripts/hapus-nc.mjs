// Menghapus berkas media berlisensi NonKomersial dari hasil build, untuk pemakaian komersial.
// NEXT_PUBLIC_HIDE_NC=1 hanya menyembunyikannya dari tampilan; berkasnya tetap tersalin sampai skrip ini dijalankan.
// Pakai: node scripts/hapus-nc.mjs [folder, bawaan "out"]   Tambahkan --lihat untuk menampilkan daftar tanpa menghapus.
import fs from "node:fs";
import path from "node:path";
const dir = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "out", lihat = process.argv.includes("--lihat");
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}`, import.meta.url), "utf8"));
const foto = Object.entries(J("radiology-meta.json").xray).filter(([, v]) => /-NC\b/.test(v.license)).map(([k]) => `radiology/${k}`);
const suara = [...fs.readFileSync(new URL("../src/data/sounds.ts", import.meta.url), "utf8").matchAll(/\{ id: "([^"]+)"[^\n]*?\bnc: true/g)].map((m) => `audio/${m[1]}`);
const list = [...foto, ...suara];
let n = 0;
for (const f of list) { const d = path.join(dir, path.dirname(f)), b = path.basename(f); if (!fs.existsSync(d)) continue; for (const x of fs.readdirSync(d)) if (path.parse(x).name === b) { n++; console.log(path.join(d, x)); if (!lihat) fs.rmSync(path.join(d, x)); } }
console.log(`${n} berkas ${lihat ? "akan dihapus" : "dihapus"} dari ${dir}`);
