"""Bangun GLB anatomi RESPIRA dari BodyParts3D v3 (CC BY-SA 2.1 JP).

Pakai: python build_anatomy.py <folder stl BodyParts3D> <folder keluaran> [bagian,...]
Bagian: lung, vessels, upper, skeleton, muscles, skin (dapat dijalankan paralel).
Struktur yang tidak ada di BodyParts3D v3 dibuat prosedural dan diberi awalan 'sk_' (skematik).
Struktur turunan (segmen, fisura, pleura) diberi awalan 'dv_' (derivasi komputasi).
"""
import sys, json, os
from collections import Counter
import numpy as np, trimesh
import networkx as nx
from scipy import ndimage as ndi
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree
from skimage import measure
from skimage.morphology import skeletonize
import anatomy_common as C
from anatomy_common import *

C.SRC, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else {"lung", "vessels", "upper", "skeleton", "muscles", "skin"}
os.makedirs(OUT, exist_ok=True)
META = {}
scenes = {}


def add(group, name, m, src="bp3d"):
    scenes.setdefault(group, trimesh.Scene())
    finalize(m, name, scenes[group])
    b = to_scene(m.vertices)
    META[name] = dict(group=group, src=src, center=[round(float(x), 3) for x in (b.min(0) + b.max(0)) / 2],
                      size=round(float(np.linalg.norm(b.max(0) - b.min(0))), 3), tris=len(m.faces))


# ---------------------------------------------------------------- paru, bronkus, pembuluh
LOBES = dict(lobe_RUL="FMA7333", lobe_RML="FMA7383", lobe_RLL="FMA7337", lobe_LUL="FMA7370", lobe_LLL="FMA7371")
SIDE = {"lobe_RUL": "R", "lobe_RML": "R", "lobe_RLL": "R", "lobe_LUL": "L", "lobe_LLL": "L"}
lobes = {}
for k, f in LOBES.items():
    m = load(f)
    m = max(m.split(only_watertight=False), key=lambda c: len(c.faces))
    lobes[k] = smooth(decimate(m, 16000), 10)
trees = {k: cKDTree(m.vertices) for k, m in lobes.items()}

# (lateral 0..1, anterior 0..1, superior 0..1) — posisi khas tiap segmen di dalam lobus
SEG = {
    "lobe_RUL": {"S1": (.35, .35, .92), "S2": (.75, .15, .45), "S3": (.6, .85, .25)},
    "lobe_RML": {"S4": (.85, .45, .55), "S5": (.35, .85, .35)},
    "lobe_RLL": {"S6": (.45, .1, .85), "S7": (.1, .5, .25), "S8": (.7, .95, .2), "S9": (.95, .5, .2), "S10": (.45, .1, .15)},
    "lobe_LUL": {"S1+2": (.45, .2, .85), "S3": (.55, .75, .7), "S4": (.8, .7, .38), "S5": (.55, .95, .1)},
    "lobe_LLL": {"S6": (.45, .1, .85), "S7+8": (.55, .95, .2), "S9": (.95, .55, .2), "S10": (.4, .1, .15)},
}


def norm_pos(lobe, P):
    lo, hi = lobes[lobe].bounds
    q = (P - lo) / (hi - lo)
    lat = 1 - q[:, 0] if SIDE[lobe] == "R" else q[:, 0]
    return np.stack([lat, 1 - q[:, 1], q[:, 2]], 1)


def skeleton_tree(m, root_xyz, pitch=1.0):
    vox = m.voxelized(pitch).fill()
    g = np.pad(vox.matrix, 2)
    g = ndi.binary_closing(g, iterations=1)
    lab, n = ndi.label(g, np.ones((3, 3, 3)))
    if n > 1:
        g = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1)
    sk = np.argwhere(skeletonize(g))
    xyz = trimesh.transform_points(sk - 2, vox.transform)
    G = nx.Graph()
    for a, b in cKDTree(sk).query_pairs(1.8):
        G.add_edge(a, b, w=float(np.linalg.norm(sk[a] - sk[b])))
    G = G.subgraph(max(nx.connected_components(G), key=len))
    nodes = np.array(G.nodes)
    root = nodes[np.argmin(np.linalg.norm(xyz[nodes] - root_xyz, axis=1))]
    T = nx.Graph(nx.minimum_spanning_tree(G, weight="w"))
    D = nx.bfs_tree(T, root)
    # pangkas duri pendek
    for leaf in [n for n in D if D.out_degree(n) == 0]:
        path, n = [], leaf
        while D.in_degree(n) and D.out_degree(n) <= 1:
            path.append(n); n = next(D.predecessors(n))
        if len(path) < 7 and n != root:
            D.remove_nodes_from(path)
    return D, xyz, root


def lobe_of(P, side):
    ks = [k for k in lobes if SIDE[k] == side]
    inside = np.stack([lobes_sdf(k, P) for k in ks], 1)
    return np.array(ks)[np.argmin(inside, 1)]


_vox = {}
def lobes_sdf(k, P):
    if k not in _vox:
        v = lobes[k].voxelized(2.0).fill()
        g = np.pad(v.matrix, 10)
        _vox[k] = (ndi.distance_transform_edt(~g) - ndi.distance_transform_edt(g), v.transform)
    d, T = _vox[k]
    ijk = trimesh.transform_points(P, np.linalg.inv(T)) + 10
    return ndi.map_coordinates(d, ijk.T, order=1, mode="nearest")


def label_tree(D, xyz, side):
    """Label tiap simpul rangka: (jenis, lobus, segmen) dari ujung distal ke proksimal."""
    tips = [n for n in D if D.out_degree(n) == 0]
    tl = dict(zip(tips, lobe_of(xyz[tips], side)))
    cnt, desc = {}, {}
    for n in reversed(list(nx.topological_sort(D))):
        s = Counter([tl[n]] if n in tl else [])
        for c in D.successors(n):
            s += cnt[c]
        cnt[n] = s
        tot = sum(s.values()) or 1
        # lobus minoritas (<12% ujung) diabaikan agar salah-tetangga tak merusak trunkus
        desc[n] = {k for k, v in s.items() if v / tot >= .12}
    lab = {}
    seg = {}
    for lobe in [k for k in lobes if SIDE[k] == side]:
        sub = [n for n in D if desc[n] == {lobe}]
        if not sub:
            continue
        S = D.subgraph(sub)
        tops = [n for n in S if S.in_degree(n) == 0]
        names = list(SEG[lobe])
        # pohon-pohon calon segmental: pecah sampai jumlahnya cukup
        def ntips(n):
            return sum(1 for d in nx.descendants(S, n) | {n} if S.out_degree(d) == 0)
        def nxt(n):
            while S.out_degree(n) == 1:
                n = next(S.successors(n))
            return n
        fr = list(tops); trunk = set()
        want = len(names) + (5 if lobe.endswith('LL') else 1)
        while len(fr) < want:
            cand = [(ntips(n), n) for n in fr if S.out_degree(nxt(n)) > 1]
            if not cand:
                break
            _, n = max(cand)
            fr.remove(n)
            m = n
            while S.out_degree(m) == 1:
                trunk.add(m); m = next(S.successors(m))
            trunk.add(m)
            fr += list(S.successors(m))
        cents = []
        for n in fr:
            t = [d for d in nx.descendants(S, n) | {n} if S.out_degree(d) == 0]
            cents.append(norm_pos(lobe, xyz[t]).mean(0))
        cents = np.array(cents); tgt = np.array([SEG[lobe][s] for s in names])
        W = np.linalg.norm(cents[:, None] - tgt[None], axis=2)
        asg = np.argmin(W, 1)
        r, c = linear_sum_assignment(W)
        asg[r] = c
        for n, a in zip(fr, asg):
            for d in nx.descendants(S, n) | {n}:
                lab[d] = ("seg", lobe, names[a]); seg[d] = names[a]
        for n in trunk:
            lab[n] = ("lobar", lobe, None)
    for n in D:
        if n not in lab:
            up = any(k.endswith("UL") for k in desc[n])
            lab[n] = ("main" if (side == "L" or up or not desc[n]) else "inter", None, None)
    return lab


if "lung" in ONLY:
    print("bronkus")
    br = load("FMA7409")
    parts = sorted(br.split(only_watertight=False), key=lambda c: -len(c.faces))[:2]
    parts = {"R": min(parts, key=lambda c: c.bounds[0][0]), "L": max(parts, key=lambda c: c.bounds[1][0])}
    seg_seeds = {k: ([], []) for k in lobes}
    for side, m in parts.items():
        root = m.vertices[np.argmin(np.linalg.norm(m.vertices - np.array([0, -82, 1308]), axis=1))]
        D, xyz, r = skeleton_tree(m, root)
        lab = label_tree(D, xyz, side)
        nodes = np.array(list(D.nodes)); keys = [lab[n] for n in nodes]
        m = decimate(m, 30000)
        near = cKDTree(xyz[nodes]).query(m.triangles_center)[1]
        cls = np.array(["|".join(str(x) for x in keys[i]) for i in near])
        for c in np.unique(cls):
            kind, lobe, s = c.split("|")
            if kind == "main": nm = f"bronchus_main_{side}"
            elif kind == "inter": nm = "bronchus_intermedius"
            elif kind == "lobar": nm = f"bronchus_lobar_{lobe[5:]}"
            else:
                nm = f"bronchus_seg_{lobe[5:]}_{s}"
            add("core", nm, submesh(m, cls == c), "bp3d+topologi")
        for n, k in zip(nodes, keys):
            if k[0] == "seg":
                seg_seeds[k[1]][0].append(xyz[n]); seg_seeds[k[1]][1].append(k[2])
        print(side, {c: int((cls == c).sum()) for c in np.unique(cls)})

    print("lobus + segmen")
    for k, m in lobes.items():
        add("core", k, m)
        P, S = np.array(seg_seeds[k][0]), np.array(seg_seeds[k][1])
        fine = m
        _, idx = cKDTree(P).query(fine.triangles_center, k=9)
        names = list(SEG[k])
        votes = np.stack([(S[idx] == s).sum(1) for s in names], 1)
        lab = votes.argmax(1)
        # haluskan label pada tetangga
        adj = fine.face_adjacency
        for _ in range(14):
            v = np.zeros((len(fine.faces), len(names)))
            v[np.arange(len(lab)), lab] += 1.2
            np.add.at(v, (adj[:, 0], lab[adj[:, 1]]), 1); np.add.at(v, (adj[:, 1], lab[adj[:, 0]]), 1)
            lab = v.argmax(1)
        for i, s in enumerate(names):
            if (lab == i).sum() > 30:
                add("segments", f"dv_seg_{k[5:]}_{s}", submesh(fine, lab == i), "derivasi")

    print("fisura, apeks, basis, hilus")
    def contact(a, b, d=4.5):
        m = lobes[a]
        lab = (trees[b].query(m.triangles_center)[0] < d).astype(float)
        adj = m.face_adjacency
        for _ in range(12):  # tutup lubang kecil dengan suara terbanyak tetangga
            v = lab * 1.05; c = np.full(len(lab), 1.05)
            np.add.at(v, adj[:, 0], lab[adj[:, 1]]); np.add.at(v, adj[:, 1], lab[adj[:, 0]])
            np.add.at(c, adj[:, 0], 1); np.add.at(c, adj[:, 1], 1)
            lab = (v / c > .42).astype(float)
        return lab > 0
    def shell(m, off):
        s = m.copy(); n = m.metadata.get("normals"); n = m.vertex_normals if n is None else n
        s.vertices = m.vertices + np.asarray(n) * off; s.metadata["normals"] = np.asarray(n); return s
    add("derived", "dv_fissure_horizontal", shell(submesh(lobes["lobe_RML"], contact("lobe_RML", "lobe_RUL")), .5), "derivasi")
    add("derived", "dv_fissure_oblique_R", shell(submesh(lobes["lobe_RLL"], contact("lobe_RLL", "lobe_RUL") | contact("lobe_RLL", "lobe_RML")), .5), "derivasi")
    add("derived", "dv_fissure_oblique_L", shell(submesh(lobes["lobe_LLL"], contact("lobe_LLL", "lobe_LUL")), .5), "derivasi")
    for side, up, low, extra in (("R", "lobe_RUL", "lobe_RLL", "lobe_RML"), ("L", "lobe_LUL", "lobe_LLL", None)):
        m = lobes[up]; z = m.triangles_center[:, 2]
        add("derived", f"dv_apex_{side}", shell(submesh(m, z > m.bounds[1][2] - 32), .6), "derivasi")
        base = []
        for k in [low, extra, up]:
            if not k: continue
            n = lobes[k].face_normals; c = lobes[k].triangles_center
            others = [o for o in lobes if o != k and SIDE[o] == side]
            far = np.min([trees[o].query(c)[0] for o in others], 0) > 4
            s = submesh(lobes[k], (n[:, 2] < -.35) & far & (c[:, 2] < 1235))
            if len(s.faces) > 40: base.append(shell(s, .6))
        b = trimesh.util.concatenate(base); b.metadata["normals"] = np.concatenate([x.metadata["normals"] for x in base])
        add("derived", f"dv_base_{side}", b, "derivasi")
        hil = np.array([-30, -88, 1268]) if side == "R" else np.array([34, -84, 1272])
        hs = []
        for k in [k for k in lobes if SIDE[k] == side]:
            c = lobes[k].triangles_center; n = lobes[k].face_normals
            med = n[:, 0] * (1 if side == "R" else -1) > .1
            e = (((c - hil) / np.array([40, 24, 38])) ** 2).sum(1) < 1
            s = submesh(lobes[k], med & e)
            if len(s.faces) > 20: hs.append(shell(s, .8))
        b = trimesh.util.concatenate(hs); b.metadata["normals"] = np.concatenate([x.metadata["normals"] for x in hs])
        add("derived", f"dv_hilum_{side}", b, "derivasi")

    print("pleura")
    for side in "RL":
        ks = [k for k in lobes if SIDE[k] == side]
        allv = np.concatenate([lobes[k].vertices for k in ks]); pad = 26; pit = 2.5
        lo, hi = allv.min(0) - pad, allv.max(0) + pad
        sh = np.ceil((hi - lo) / pit).astype(int)
        ax = [lo[i] + pit * np.arange(sh[i]) for i in range(3)]
        P = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
        d = np.min([lobes_sdf(k, P.reshape(-1, 3)) for k in ks], 0).reshape(sh) * 2.0
        g = d < 2
        g = ndi.binary_closing(g, iterations=7)
        # resesus kostodiafragmatikus: perluas bagian kostal bawah ke kaudal
        ext = g.copy()
        zc = ax[2]
        rim = ndi.binary_erosion(g, iterations=5)
        shellg = g & ~rim
        for s in range(1, 11):
            sh2 = np.zeros_like(g); sh2[:, :, :-s] = shellg[:, :, s:]
            lat = P[..., 0] < -45 if side == "R" else P[..., 0] > 45
            post = P[..., 1] > -70
            ext |= sh2 & (P[..., 2] < 1200) & (lat | post)
        f = ndi.gaussian_filter(ext.astype(float), 1.5)
        v, fc, _, _ = measure.marching_cubes(f, .42, spacing=(pit,) * 3)
        pm = trimesh.Trimesh(v + lo, fc[:, ::-1], process=True)
        if pm.volume < 0: pm.invert()
        pm = decimate(smooth(max(pm.split(only_watertight=False), key=lambda c: len(c.faces)), 20), 9000)
        n = pm.face_normals; c = pm.triangles_center
        medial = n[:, 0] * (1 if side == "R" else -1)
        lab = np.zeros(len(n), int)                       # 0 kostal
        lab[(medial > .55) & (np.abs(c[:, 0]) < 62)] = 1  # mediastinal
        lab[(n[:, 2] < -.45) & (c[:, 2] < 1215)] = 2      # diafragmatik
        lab[c[:, 2] > pm.bounds[1][2] - 26] = 3           # servikal
        adj = pm.face_adjacency
        for _ in range(16):
            vv = np.zeros((len(lab), 4)); vv[np.arange(len(lab)), lab] += 1.1
            np.add.at(vv, (adj[:, 0], lab[adj[:, 1]]), 1); np.add.at(vv, (adj[:, 1], lab[adj[:, 0]]), 1)
            lab = vv.argmax(1)
        for i, nm in enumerate(["costal", "mediastinal", "diaphragmatic", "cervical"]):
            add("pleura", f"dv_pleura_{nm}_{side}", submesh(pm, lab == i), "derivasi")
        for k in ks:
            add("pleura", f"dv_pleura_visceral_{k[5:]}", shell(decimate(lobes[k], 7000), .9), "derivasi")

if "vessels" in ONLY:
    print("pembuluh")
    pa = load("FMA66326")
    root = pa.vertices[np.argmin(np.linalg.norm(pa.vertices - np.array([18, -140, 1262]), axis=1))]
    D, xyz, r = skeleton_tree(pa, root)
    desc = {}
    for n in reversed(list(nx.topological_sort(D))):
        s = set() if D.out_degree(n) else {"R" if xyz[n][0] < 0 else "L"}
        for c in D.successors(n): s |= desc[c]
        desc[n] = s
    side = {n: ("trunk" if len(desc[n]) == 2 else next(iter(desc[n]))) for n in D}
    dist = nx.single_source_shortest_path_length(D, r)
    nodes = np.array(list(D.nodes))
    pam = decimate(pa, 46000)
    near = cKDTree(xyz[nodes]).query(pam.triangles_center)[1]
    lab = np.array([side[nodes[i]] for i in near])
    print({x: int((lab == x).sum()) for x in np.unique(lab)}, xyz[r])
    add("vessels", "pa_trunk", submesh(pam, lab == "trunk"), "bp3d+topologi")
    add("vessels", "pa_right", submesh(pam, lab == "R"), "bp3d+topologi")
    add("vessels", "pa_left", submesh(pam, lab == "L"), "bp3d+topologi")
    pv = sorted(load("FMA66643").split(only_watertight=False), key=lambda c: -len(c.faces))[:4]
    for c in pv:
        s = "R" if c.centroid[0] < 0 else "L"
        others = [o for o in pv if (o.centroid[0] < 0) == (c.centroid[0] < 0)]
        p = "sup" if c.bounds[1][2] >= max(o.bounds[1][2] for o in others) else "inf"
        add("vessels", f"pv_{s}_{p}", decimate(c, 9000))
    add("vessels", "heart", decimate(load("FMA7274"), 36000))
    for nm, f in dict(aorta_asc="FMA3736", aorta_arch="FMA3768", aorta_desc="FMA3784", svc="FMA4720", ivc="FMA10951").items():
        m = load(f)
        if nm in ("aorta_desc",): m = decimate(m, 5000)
        add("vessels", nm, m)
    # arteri & vena bronkial (skematik): dari aorta desendens, menempel dinding posterior bronkus utama
    def curve(ctrl, n=26):
        from scipy.interpolate import splprep, splev
        tck, _ = splprep(np.array(ctrl, float).T, s=0, k=min(3, len(ctrl) - 1)); return np.array(splev(np.linspace(0, 1, n), tck)).T
    ba = [tube(curve([(14, -66, 1290), (2, -66, 1296), (-12, -72, 1293), (-28, -72, 1280), (-42, -70, 1262)]), np.linspace(1.5, .8, 26)),
          tube(curve([(18, -68, 1285), (24, -70, 1286), (34, -72, 1280), (46, -72, 1268)]), np.linspace(1.5, .8, 26)),
          tube(curve([(16, -70, 1274), (26, -68, 1272), (38, -66, 1262), (50, -62, 1250)]), np.linspace(1.4, .7, 26))]
    bv = [tube(curve([(-46, -66, 1264), (-30, -67, 1278), (-14, -62, 1290), (-10, -56, 1300)]), np.linspace(.8, 1.4, 26)),
          tube(curve([(50, -67, 1266), (36, -67, 1276), (26, -60, 1288), (22, -52, 1298)]), np.linspace(.8, 1.4, 26))]
    add("vessels", "sk_bronchial_arteries", trimesh.util.concatenate(ba), "skematik")
    add("vessels", "sk_bronchial_veins", trimesh.util.concatenate(bv), "skematik")

if "upper" in ONLY:
    print("saluran napas atas")
    tr = max(load("FMA7394").split(only_watertight=False), key=lambda c: len(c.faces))
    zc = tr.triangles_center[:, 2]
    add("airway", "trachea", submesh(tr, zc < 1402))
    add("airway", "cricoid", submesh(tr, zc >= 1402))
    tb = tr.bounds
    add("airway", "sk_carina", sdf_mesh(lambda P: smin(capsule(P, (0, -90, 1297), (0, -74, 1297), 1.7), capsule(P, (0, -86, 1300), (0, -78, 1300), 1.4), 2), (-5, -96, 1291), (5, -68, 1306), .6), "skematik")
    add("upper", "thyroid_cartilage", decimate(load("FMA55099"), 9000))
    add("upper", "hyoid", load("FMA52749"))
    # epiglotis: daun melengkung, tangkai pada sudut dalam kartilago tiroid
    u, v = np.meshgrid(np.linspace(0, 1, 46), np.linspace(-1, 1, 31), indexing="ij")
    w = 1.8 + 10.2 * np.sin(np.pi * np.clip(u, 0, 1) ** .8 * .62) ** 1.5 * (1 - .62 * np.clip((u - .72) / .28, 0, 1) ** 2.2)
    X = w * v; Zp = 1417 + 38 * u - 1.5 * np.abs(v) ** 2 * u
    Y = -119 + 11 * u ** 1.4 - 5 * np.clip(u - .7, 0, 1) - 4.5 * (v ** 2) * np.sin(np.pi * u) * -1
    def sheet(X, Y, Z, th):
        n, m = X.shape; a = np.stack([X, Y, Z], -1).reshape(-1, 3); F = []
        for i in range(n - 1):
            for j in range(m - 1):
                p = i * m + j; F += [[p, p + 1, p + m], [p + 1, p + m + 1, p + m]]
        s = trimesh.Trimesh(a, F, process=False); nn = s.vertex_normals.copy()
        k = len(a); V = np.concatenate([a + nn * th / 2, a - nn * th / 2]); F = np.array(F)
        G = [F, F[:, ::-1] + k]
        rim = [i * m for i in range(n)] + [(n - 1) * m + j for j in range(1, m)] + [(n - 1 - i) * m + m - 1 for i in range(1, n)] + [m - 1 - j for j in range(1, m - 1)]
        E = []
        for i in range(len(rim)):
            p, q = rim[i], rim[(i + 1) % len(rim)]; E += [[p, p + k, q], [q, p + k, q + k]]
        r = trimesh.Trimesh(V, np.concatenate(G + [np.array(E)]), process=True); trimesh.repair.fix_normals(r); return r
    add("upper", "sk_epiglottis", smooth(sheet(X, Y, Zp, 1.7).subdivide(), 6), "skematik")
    def aryt(P):
        d = 1e3 * np.ones(P.shape[:-1])
        for s in (-1, 1):
            d = np.minimum(d, smin(capsule(P, (s * 6.5, -93, 1417), (s * 4.5, -95, 1428), 2.6), capsule(P, (s * 6.5, -93, 1417), (s * 2.6, -103, 1418.5), 1.4), 2.5))
        return d
    add("upper", "sk_arytenoid", sdf_mesh(aryt, (-14, -112, 1409), (14, -86, 1434), .7), "skematik")
    def vocal(P):
        d = 1e3 * np.ones(P.shape[:-1])
        for s in (-1, 1):
            d = np.minimum(d, capsule(P, (s * .8, -121, 1418.5), (s * 2.6, -101, 1418.5), 1.5))
            d = np.minimum(d, capsule(P, (s * 2.4, -119, 1424), (s * 4.8, -100, 1424), 1.7))
        return d
    add("upper", "sk_vocal_folds", sdf_mesh(vocal, (-10, -127, 1412), (10, -95, 1430), .6), "skematik")
    # faring: dinding posterior + lateral (lempeng melengkung terbuka ke anterior)
    def pharynx(z0, z1, cy0, cy1, rx0, rx1, ry0, ry1, open_deg):
        t, a = np.meshgrid(np.linspace(0, 1, 26), np.linspace(-np.pi + np.radians(open_deg), np.pi - np.radians(open_deg), 44), indexing="ij")
        rx, ry, cy = rx0 + (rx1 - rx0) * t, ry0 + (ry1 - ry0) * t, cy0 + (cy1 - cy0) * t
        return sheet(rx * np.sin(a), cy + ry * np.cos(a), z0 + (z1 - z0) * t, 2.2)
    add("upper", "sk_laryngopharynx", pharynx(1406, 1444, -98, -108, 12, 17, 9, 11, 78), "skematik")
    add("upper", "sk_oropharynx", pharynx(1444, 1484, -108, -116, 17, 16, 11, 13, 72), "skematik")
    add("upper", "sk_nasopharynx", pharynx(1484, 1511, -116, -124, 16, 13, 13, 14, 64), "skematik")
    # rongga hidung + konka media/superior + sinus paranasal
    def cav(P):
        d = 1e3 * np.ones(P.shape[:-1])
        for s in (-1, 1):
            a = ellipsoid(P, (s * 6.2, -168, 1500), (4.2, 38, 9)); b = ellipsoid(P, (s * 4.6, -162, 1516), (2.8, 28, 16))
            d = np.minimum(d, smin(a, b, 4))
        return d
    add("upper", "sk_nasal_cavity", sdf_mesh(cav, (-14, -210, 1486), (14, -126, 1536), 1.0), "skematik")
    def concha(zc, yc, ln, r, dx):
        def f(P):
            d = 1e3 * np.ones(P.shape[:-1])
            for s in (-1, 1):
                q = P.copy(); y = (q[..., 1] - yc) / ln
                z0 = zc - 3 * y ** 2 * 2
                rr = r * np.sqrt(np.clip(1 - y ** 2, 0.02, 1))
                tubed = np.hypot((q[..., 0] - s * dx) * 1.5, q[..., 2] - z0) - rr
                d = np.minimum(d, np.maximum(tubed, (np.abs(y) - 1) * ln))
            return d
        return f
    add("upper", "sk_concha_middle", sdf_mesh(concha(1514, -156, 19, 4.4, 7.4), (-14, -180, 1504), (14, -134, 1522), .7), "skematik")
    add("upper", "sk_concha_superior", sdf_mesh(concha(1524, -149, 12, 2.8, 6.2), (-12, -166, 1516), (12, -134, 1531), .6), "skematik")
    def blob(cs, k=3, amp=.6):
        def f(P):
            d = None
            for c, r in cs:
                for s in (-1, 1):
                    e = ellipsoid(P, (s * c[0], c[1], c[2]), r); d = e if d is None else smin(d, e, k)
            return d + amp * np.sin(P[..., 0] * .55) * np.sin(P[..., 1] * .5) * np.sin(P[..., 2] * .5)
        return f
    add("upper", "sk_sinus_maxillary", sdf_mesh(blob([((27, -160, 1505), (10, 14, 15)), ((24, -156, 1494), (9, 11, 8))]), (-42, -182, 1480), (42, -138, 1526), 1.1), "skematik")
    add("upper", "sk_sinus_frontal", sdf_mesh(blob([((9, -175, 1549), (8, 4.2, 12)), ((17, -172, 1546), (8, 4, 7))]), (-30, -184, 1532), (30, -164, 1566), .9), "skematik")
    add("upper", "sk_sinus_sphenoid", sdf_mesh(blob([((7, -124, 1521), (6.4, 10, 8.5))], 1), (-17, -138, 1508), (17, -110, 1534), .9), "skematik")
    eth = [((10.5 + (i % 2) * 2.2, -166 + 6.6 * (i // 2), 1521 + 5 * (i % 3 == 0)), (3.4, 4.0, 4.2)) for i in range(10)]
    add("upper", "sk_sinus_ethmoid", sdf_mesh(blob(eth, .8, .2), (-19, -174, 1512), (19, -130, 1534), .8), "skematik")
    nc = load("FMA71704"); add("upper", "nasal_cartilage", nc)
    add("upper", "septum_vomer", load("FMA9710")); add("upper", "ethmoid", load("FMA52740"))
    add("upper", "concha_inferior", trimesh.util.concatenate([load("FMA54737"), load("FMA54738")]))
    add("upper", "nasal_bone", trimesh.util.concatenate([load("FMA53647"), load("FMA53648")]))

if "skeleton" in ONLY:
    print("kerangka")
    def cat(ids, each): return trimesh.util.concatenate([decimate(load(i), each) for i in ids])
    ribsR = "7857 7882 7909 7957 8066 8175 8229 8283 8364 8445 8531 8533".split()
    ribsL = "7987 8012 8039 8148 8093 8202 8256 8310 8391 8472 8532 8534".split()
    add("skeleton", "ribs", cat(["FMA" + r for r in ribsR + ribsL], 1700))
    add("skeleton", "costal_cartilage", cat(["BP24", "BP28"] + ["FMA" + c for c in "7875 7886 7913 7976 8005 8031 8058 8070 8112 8167 8194 8221 8248 8275".split()], 900))
    add("skeleton", "sternum", cat(["FMA7486", "FMA7487", "FMA7488"], 2600))
    add("skeleton", "vertebrae", cat(["FMA" + v for v in "12519 12520 12521 12522 12523 12524 12525 9165 9187 9209 9248 9922 9945 9968 9991 10014 10037 10059 10081 13072 13073 13074".split()], 2300))
    add("skeleton", "discs", cat(["FMA" + v for v in "25058 13896 13897 13898 13899 13900 10458 13495 13500 13501 13502 13503 13504 13505 13506 13507 13508 13509 16033 16034".split()], 420))
    add("skeleton", "clavicle_scapula", cat(["FMA13322", "FMA13323", "FMA13395", "FMA13396"], 3200))
    add("skeleton", "skull", cat(["FMA52735", "FMA52734", "FMA52738", "FMA52739", "FMA52788", "FMA52789", "FMA53649", "FMA53650", "FMA52736", "FMA52748"], 5200))

if "muscles" in ONLY:
    print("otot")
    add("muscles", "diaphragm", decimate(load("FMA13295"), 24000))
    add("muscles", "intercostal_external", decimate(load("FMA9756"), 30000))
    add("muscles", "intercostal_internal", decimate(load("FMA9757"), 30000))
    add("muscles", "scm", cat(["FMA13408", "FMA13409"], 3000))
    add("muscles", "scalene", cat(["FMA" + v for v in "13388 13389 13390 13391 13392 13393".split()], 1600))
    add("muscles", "pectoralis_minor", cat(["FMA13375", "FMA13376"], 2600))
    add("muscles", "serratus_anterior", cat(["FMA13398", "FMA13399"], 7000))
    add("muscles", "esophagus", load("FMA7131"))

if "skin" in ONLY:
    print("kulit")
    # mesh kulit BodyParts3D berlapis dalam+luar: rekonstruksi permukaan luar lewat voksel
    sk = load("FMA7163")
    pts, _ = trimesh.sample.sample_surface(sk, 9_000_000, seed=1)
    pts = np.concatenate([pts, sk.vertices])
    pit, lo, hi = 1.7, np.array([-226.0, -236, 984]), np.array([226.0, 48, 1646])
    pts = pts[((pts > lo) & (pts < hi)).all(1)]
    g = np.zeros(np.ceil((hi - lo) / pit).astype(int) + 6, bool)
    g[tuple((((pts - lo) / pit).astype(int) + 3).T)] = True
    g = ndi.binary_closing(g, iterations=4)
    for ax in (2, 1, 0, 2):  # isi interior dari tiga arah agar celah aksila tertutup
        for k in range(g.shape[ax]):
            s = [slice(None)] * 3; s[ax] = k
            g[tuple(s)] = ndi.binary_fill_holes(g[tuple(s)])
    g = ndi.binary_opening(g, iterations=2)
    f = ndi.gaussian_filter(g.astype(np.float32), 1.0)
    v, fc, _, _ = measure.marching_cubes(f, .5, spacing=(pit,) * 3)
    sk = trimesh.Trimesh(v + lo - 3 * pit, fc[:, ::-1], process=True)
    sk = max(sk.split(only_watertight=False), key=lambda c: len(c.faces))
    if sk.volume < 0: sk.invert()
    sk = smooth(decimate(sk, 60000), 4); c = sk.triangles_center
    nose = (np.abs(c[:, 0]) < 19) & (c[:, 1] < -184 + np.abs(c[:, 0]) * -.2) & (c[:, 2] > 1483) & (c[:, 2] < 1530)
    print("hidung", int(nose.sum()))
    add("skin", "skin", submesh(sk, ~nose)); add("skin", "external_nose", submesh(sk, nose))

tot = 0
for g, s in scenes.items():
    s.export(f"{OUT}/{g}.glb"); t = sum(len(x.faces) for x in s.geometry.values()); tot += t
    print(g, len(s.geometry), t, os.path.getsize(f"{OUT}/{g}.glb") // 1024, "KB")
json.dump(META, open(f"{OUT}/meta-{'-'.join(sorted(ONLY))}.json", "w"), indent=0)
print("total tris", tot)
