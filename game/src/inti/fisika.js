import RAPIER from '@dimforge/rapier3d-compat';
export async function buatFisika(cetak, pohon) {
  await RAPIER.init(); const w = new RAPIER.World({ x: 0, y: -22, z: 0 }); let n = 0;
  const statis = (d) => { w.createCollider(d); n++; };
  statis(new RAPIER.ColliderDesc(new RAPIER.HalfSpace({ x: 0, y: 1, z: 0 }))); // tanah; kotak raksasa kurang presisi
  for (const c of cetak) {
    for (const k of c.kotakFisika) statis(RAPIER.ColliderDesc.cuboid(...k.h.map((v) => Math.max(v, .01))).setTranslation(...k.p).setRotation({ x: 0, y: Math.sin(k.putar / 2), z: 0, w: Math.cos(k.putar / 2) }));
    for (const t of c.cembungFisika) { const d = RAPIER.ColliderDesc.convexHull(new Float32Array(t)); if (d) statis(d); }
    if (c.jala.i.length) statis(RAPIER.ColliderDesc.trimesh(new Float32Array(c.jala.p), new Uint32Array(c.jala.i)));
  }
  for (const [x, y, h] of pohon) if (h > 4) statis(RAPIER.ColliderDesc.cylinder(h * .2, Math.max(.12, h * .02)).setTranslation(x, h * .2, -y));
  return { RAPIER, dunia: w, jumlah: n };
}
