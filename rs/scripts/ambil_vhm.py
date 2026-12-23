"""Ambil paru Visible Human (NIH 3D 33561) dari FBX: posisi, segitiga, dan UV tiap bagian.

Pakai: <python dengan modul bpy> -I scripts/ambil_vhm.py <vhm_pieces.fbx> <vhm.pkl>
"""
import sys, pickle, numpy as np, bpy
asal, tujuan = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=asal)
out = {}
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    me = o.data; me.calc_loop_triangles(); M = np.array(o.matrix_world)
    v = np.array([x.co for x in me.vertices]); v = (np.c_[v, np.ones(len(v))] @ M.T)[:, :3]; v = np.c_[v[:, 0], v[:, 2], -v[:, 1]]
    lt = np.array([t.loops for t in me.loop_triangles]); lv = np.array([l.vertex_index for l in me.loops]); uv = np.array([u.uv for u in me.uv_layers[0].data])
    key = np.c_[lv, np.round(uv * 65536).astype(int)]; u, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    out[o.name] = dict(v=v[lv[i]], uv=uv[i], f=inv.ravel()[lt])
pickle.dump(out, open(tujuan, 'wb')); print(len(out), 'bagian')
