import { buildAcinus, buildAlveolus } from "./field";
const ctx = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage: (m: unknown, t: Transferable[]) => void };
ctx.onmessage = (e: MessageEvent<{ kind: string; h: number }>) => {
  const r = e.data.kind === "asinus" ? buildAcinus(e.data.h) : buildAlveolus(e.data.h);
  ctx.postMessage(r, [r.mesh.pos.buffer, r.mesh.nor.buffer, r.mesh.idx.buffer, r.mesh.a.buffer, r.mesh.b.buffer, ...r.paths.map((p) => p.buffer)]);
};
