"""Utilitas bersama pipeline anatomi 3D RESPIRA (BodyParts3D v3 -> GLB)."""
import numpy as np, trimesh, fast_simplification
from scipy import ndimage as ndi, sparse
from scipy.spatial import cKDTree
from skimage import measure

SRC = None  # diisi oleh build_anatomy.py
CENTER = np.array([0.0, -100.0, 1270.0])  # pusat toraks (mm, koordinat BodyParts3D)
SCALE = 0.01  # 1 unit scene = 100 mm


def load(fid):
    m = trimesh.load(f"{SRC}/{fid}.stl", process=True)
    m.merge_vertices()
    return m


def decimate(m, target):
    if len(m.faces) <= target:
        return m
    v, f = fast_simplification.simplify(
        np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32),
        target_reduction=float(1 - target / len(m.faces)), agg=5)
    out = trimesh.Trimesh(v, f, process=True)
    out.update_faces(out.nondegenerate_faces())
    out.remove_unreferenced_vertices()
    return clean_spikes(out, m)


def smooth(m, it=6):
    """Taubin dengan bobot seragam; simpul yang melenceng dikembalikan ke posisi asal."""
    n = len(m.vertices)
    e = m.edges_unique
    A = sparse.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
    deg = np.asarray(A.sum(1)).ravel()
    ok = deg > 2
    D = sparse.diags(1 / np.maximum(deg, 1))
    v0 = np.array(m.vertices)
    v = v0.copy()
    for _ in range(it):
        for k in (0.5, -0.53):
            v[ok] += k * ((D @ (A @ v)) - v)[ok]
    bad = np.linalg.norm(v - v0, axis=1) > 6
    v[bad] = v0[bad]
    m.vertices = v
    return m


def clean_spikes(m, ref, tol=3.0):
    """Tempelkan simpul hasil desimasi yang keluar dari permukaan asli."""
    d, i = cKDTree(ref.vertices).query(m.vertices)
    v = np.array(m.vertices)
    v[d > tol] = ref.vertices[i[d > tol]]
    m.vertices = v
    return m


def to_scene(v):
    """mm BodyParts3D (x kiri pasien, y posterior, z atas) -> unit scene (y atas, z anterior)."""
    p = (np.asarray(v, float) - CENTER) * SCALE
    return np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)


def submesh(m, mask):
    """Ambil sebagian face tanpa menghitung ulang normal (agar tidak ada garis sambungan)."""
    n = np.asarray(m.vertex_normals)
    f = m.faces[mask]
    used, inv = np.unique(f, return_inverse=True)
    s = trimesh.Trimesh(m.vertices[used], inv.reshape(-1, 3), process=False)
    s.metadata["normals"] = n[used]
    return s


def finalize(m, name, scene, color=(200, 200, 200)):
    n = m.metadata.get("normals")
    if n is None:
        n = np.asarray(m.vertex_normals)
    nn = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1)
    g = trimesh.Trimesh(to_scene(m.vertices), m.faces, vertex_normals=nn, process=False)
    g.visual = trimesh.visual.TextureVisuals(
        material=trimesh.visual.material.PBRMaterial(name="m", baseColorFactor=[*color, 255]))
    scene.add_geometry(g, node_name=name, geom_name=name)


def sdf_mesh(fn, lo, hi, pitch, level=0.0, it=4):
    """Marching cubes dari fungsi jarak fn(P) pada kotak lo..hi (mm)."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    axes = [np.arange(lo[i], hi[i] + pitch, pitch) for i in range(3)]
    P = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    d = fn(P)
    v, f, _, _ = measure.marching_cubes(d, level, spacing=(pitch,) * 3)
    m = trimesh.Trimesh(v + lo, f[:, ::-1], process=True)
    if m.volume < 0:
        m.invert()
    m = smooth(m, it) if it else m
    return decimate(m, 7000)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def ellipsoid(P, c, r):
    r = np.asarray(r, float)
    q = (P - np.asarray(c, float)) / r
    k = np.linalg.norm(q, axis=-1)
    return (k - 1) * r.min()


def capsule(P, a, b, r):
    a, b = np.asarray(a, float), np.asarray(b, float)
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - r


def tube(pts, radii, seg=10):
    """Selang sederhana mengikuti titik (untuk pembuluh bronkial skematik)."""
    pts = np.asarray(pts, float)
    t = np.gradient(pts, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    up = np.array([0.3, 0.2, 0.9])
    V, F = [], []
    for i, (p, d) in enumerate(zip(pts, t)):
        u = np.cross(d, up); u /= np.linalg.norm(u)
        w = np.cross(d, u)
        for k in range(seg):
            a = 2 * np.pi * k / seg
            V.append(p + radii[i] * (np.cos(a) * u + np.sin(a) * w))
    for i in range(len(pts) - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            F += [[a, b, a + seg], [b, b + seg, a + seg]]
    return trimesh.Trimesh(V, F, process=False)
