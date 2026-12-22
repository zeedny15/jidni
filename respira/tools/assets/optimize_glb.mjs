// Kompresi GLB: kuantisasi + meshopt, plus versi ringan (LOD) untuk perangkat seluler.
// Pakai: node optimize_glb.mjs <masuk> <keluar>
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { dedup, weld, simplify, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import fs from "node:fs";
import path from "node:path";
const [, , IN, OUT] = process.argv;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(IN).filter((f) => f.endsWith(".glb"))) {
  for (const [suffix, ratio] of [["", 1], ["-lite", 0.35]]) {
    const doc = await io.read(path.join(IN, f));
    const steps = [weld(), prune({ keepAttributes: true })];
    if (ratio < 1) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.004 }));
    steps.push(meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 14, quantizeNormal: 8 }));
    await doc.transform(...steps);
    const out = path.join(OUT, f.replace(".glb", suffix + ".glb"));
    await io.write(out, doc);
    console.log(path.basename(out), (fs.statSync(out).size / 1024) | 0, "KB");
  }
}
