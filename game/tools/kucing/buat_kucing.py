"""Membentuk kucing: permukaan dari fungsi jarak, dirampingkan, lalu diberi bobot rangka. Hasil: public/warga/kucing.bin
Jalankan: python3 buat_kucing.py  (perlu numpy, scipy, fast-simplification)"""
import json, os, struct, sys
import numpy as np
from scipy.sparse import coo_matrix

H = .0024; X0 = np.array([-.070, -.004, -.515]); X1 = np.array([.070, .412, .312])
V = lambda *a: np.array(a, float)

def elips(p, c, r):
    r = np.asarray(r, float); q = (p - c) / r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / r, axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def kerucut(p, a, b, ra, rb):
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
def gabung(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def kikis(a, b, k):
    return -gabung(-a, b, k)

def telinga(p, s):
    a, b = V(s * .0235, .3440, .2230), V(s * .0372, .3905, .2140); ax = b - a; L = np.linalg.norm(ax); ax /= L
    dep = V(s * .50, .05, 1.); dep -= ax * (dep @ ax); dep /= np.linalg.norm(dep); sam = np.cross(ax, dep)
    q = p - a; t = q @ ax / L; u = q @ sam; v = q @ dep; tt = np.clip(t, -.25, 1); w = .0188 * np.power(np.clip(1 - tt, 0, 1.3), .72) + .0022
    luar = (np.hypot(u / w, (v + .15 * w) / (w * .62)) - 1) * w * .62; luar = np.maximum(luar, np.maximum(t - 1, -.25 - t) * L)
    wi = np.maximum(w - .0034, .0006); dalam = (np.hypot(u / wi, (v - .62 * w) / (wi * .92)) - 1) * wi * .8; dalam = np.maximum(dalam, np.maximum(t - .93, .02 - t) * L)
    return luar, dalam

KAKI = {}
for s, n in ((1, 'L'), (-1, 'R')):
    KAKI['d' + n] = [V(s * .031, .178, .104), V(s * .0315, .112, .088), V(s * .030, .042, .099), V(s * .030, .012, .108)]
    KAKI['b' + n] = [V(s * .032, .196, -.146), V(s * .0385, .130, -.106), V(s * .0355, .072, -.186), V(s * .035, .012, -.160)]
EKOR = [V(0, .238, -.192), V(0, .222, -.248), V(0, .198, -.306), V(0, .184, -.366), V(0, .188, -.426), V(0, .206, -.484)]
REKOR = [.0168, .0142, .0134, .0128, .0118, .0080]

def jarak(p, bagian=False):
    dada = elips(p, V(0, .213, .080), (.045, .059, .088)); d = gabung(dada, elips(p, V(0, .216, -.025), (.0445, .051, .115)), .03); d = gabung(d, elips(p, V(0, .220, -.135), (.043, .053, .072)), .03)
    d = gabung(d, elips(p, V(0, .206, .145), (.033, .040, .034)), .03); d = gabung(d, kerucut(p, V(0, .236, .126), V(0, .306, .204), .045, .0345), .03)
    for s in (1, -1):
        d = gabung(d, elips(p, V(s * .028, .206, .100), (.021, .046, .034)), .018); k = KAKI['dL' if s > 0 else 'dR']
        kk = gabung(kerucut(p, k[0], k[1], .0215, .0160), kerucut(p, k[1], k[2], .0158, .0116), .010); kk = gabung(kk, elips(p, V(s * .030, .0140, .1125), (.0148, .0132, .0205)), .010)
        for i in range(4): kk = gabung(kk, np.linalg.norm(p - V(s * .030 + (i - 1.5) * .0068, .0098, .1285 - abs(i - 1.5) * .0022), axis=-1) - .0056, .003)
        d = gabung(d, kk, .016); k = KAKI['bL' if s > 0 else 'bR']; d = gabung(d, elips(p, V(s * .030, .186, -.142), (.0215, .056, .047)), .018)
        kk = gabung(kerucut(p, k[0], k[1], .034, .0205), kerucut(p, k[1], k[2], .0195, .0112), .012); kk = gabung(kk, kerucut(p, k[2], V(s * .035, .020, -.163), .0112, .0108), .007); kk = gabung(kk, elips(p, V(s * .035, .0132, -.146), (.0142, .0125, .0230)), .009)
        for i in range(4): kk = gabung(kk, np.linalg.norm(p - V(s * .035 + (i - 1.5) * .0064, .0094, -.1265 - abs(i - 1.5) * .0022), axis=-1) - .0054, .003)
        d = gabung(d, kk, .016)
    e = 1e9
    for i in range(5): e = np.minimum(e, kerucut(p, EKOR[i], EKOR[i + 1], REKOR[i], REKOR[i + 1])) if i else kerucut(p, EKOR[0], EKOR[1], REKOR[0], REKOR[1])
    d = gabung(d, e, .018)
    k = elips(p, V(0, .3260, .2270), (.0355, .0330, .0420))
    for s in (1, -1): k = gabung(k, elips(p, V(s * .0185, .3130, .2360), (.0222, .0208, .0255)), .012)
    k = gabung(k, elips(p, V(0, .3085, .2640), (.0175, .0140, .0200)), .012); k = gabung(k, kerucut(p, V(0, .3365, .2520), V(0, .3185, .2820), .0105, .0060), .010); k = gabung(k, np.linalg.norm(p - V(0, .2955, .2690), axis=-1) - .0082, .008)
    for s in (1, -1): k = gabung(k, elips(p, V(s * .0080, .3055, .2770), (.0098, .0088, .0100)), .0045); k = gabung(k, elips(p, V(s * .0165, .3385, .2500), (.0115, .0060, .0085)), .008)
    k = gabung(k, elips(p, V(0, .3142, .2868), (.0056, .0038, .0036)), .0025)
    for s in (1, -1): k = kikis(k, elips(p, V(s * .0178, .3270, .2620), (.0098, .0074, .0100)), .0035)
    for s in (1, -1):
        l, di = telinga(p, s); k = gabung(k, l, .007); k = np.maximum(k, -di)
    d = gabung(d, k, .020); return d

def permukaan():
    n = np.ceil((X1 - X0) / H).astype(int) + 1; ax = [X0[i] + np.arange(n[i]) * H for i in range(3)]; F = np.empty(n, np.float32)
    for i in range(0, n[0], 6): P = np.stack(np.meshgrid(ax[0][i:i + 6], ax[1], ax[2], indexing='ij'), -1); F[i:i + 6] = jarak(P)
    s = F < 0; c = np.zeros(n - 1, np.uint8)
    for a in range(8): c += s[(a >> 2):n[0] - 1 + (a >> 2), (a >> 1 & 1):n[1] - 1 + (a >> 1 & 1), (a & 1):n[2] - 1 + (a & 1)]
    akt = np.argwhere((c > 0) & (c < 8)); idx = -np.ones(n - 1, np.int64); idx[tuple(akt.T)] = np.arange(len(akt)); jml = np.zeros((len(akt), 3)); byk = np.zeros(len(akt))
    pjr = [(a, b) for a in range(8) for b in range(a + 1, 8) if bin(a ^ b).count('1') == 1]; of = np.array([[a >> 2, a >> 1 & 1, a & 1] for a in range(8)])
    for a, b in pjr:
        fa = F[tuple((akt + of[a]).T)]; fb = F[tuple((akt + of[b]).T)]; m = (fa < 0) != (fb < 0); t = np.where(m, fa / np.where(m, fa - fb, 1), 0); jml += m[:, None] * (of[a] + t[:, None] * (of[b] - of[a])); byk += m
    v = X0 + (akt + jml / byk[:, None]) * H; q = []
    for d in range(3):
        e = [slice(None)] * 3; g = [slice(None)] * 3; e[d] = slice(0, -1); g[d] = slice(1, None); m = np.argwhere(s[tuple(e)] != s[tuple(g)]); o1, o2 = [(d + 1) % 3, (d + 2) % 3]; ok = (m[:, o1] > 0) & (m[:, o2] > 0) & (m[:, o1] < n[o1] - 1) & (m[:, o2] < n[o2] - 1); m = m[ok]; balik = ~s[tuple(m.T)]
        def ce(a, b): w = m.copy(); w[:, o1] -= a; w[:, o2] -= b; return idx[tuple(w.T)]
        k = np.stack([ce(1, 1), ce(0, 1), ce(0, 0), ce(1, 0)], 1); k[balik] = k[balik][:, ::-1]; q.append(k)
    q = np.concatenate(q); return v, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])

def gradien(p, e=.0006):
    g = np.stack([jarak(p + e * np.eye(3)[i]) - jarak(p - e * np.eye(3)[i]) for i in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)

# rangka: nama, induk, pangkal
TULANG = [('pinggul', None, V(0, .225, -.150)), ('perut', 'pinggul', V(0, .228, -.050)), ('dada', 'perut', V(0, .226, .050)), ('leher', 'dada', V(0, .246, .135)), ('kepala', 'leher', V(0, .306, .205))]
for n in ('L', 'R'):
    TULANG += [('lengan' + n, 'dada', KAKI['d' + n][0]), ('hasta' + n, 'lengan' + n, KAKI['d' + n][1]), ('tapakD' + n, 'hasta' + n, KAKI['d' + n][2]), ('paha' + n, 'pinggul', KAKI['b' + n][0]), ('betis' + n, 'paha' + n, KAKI['b' + n][1]), ('tapakB' + n, 'betis' + n, KAKI['b' + n][2])]
for i in range(5): TULANG.append((f'ekor{i}', f'ekor{i - 1}' if i else 'pinggul', EKOR[i]))
for n, s in (('L', 1), ('R', -1)): TULANG.append(('telinga' + n, 'kepala', V(s * .0235, .3470, .2220)))
NAMA = [t[0] for t in TULANG]
UJUNG = {'pinggul': (V(0, .225, -.050), .045), 'perut': (V(0, .226, .050), .045), 'dada': (V(0, .235, .130), .046), 'leher': (V(0, .300, .200), .033), 'kepala': (V(0, .312, .262), .030)}
for n in ('L', 'R'):
    for a, b, k, r in (('lengan', 'hasta', 'd', .020), ('hasta', 'tapakD', 'd', .013), ('paha', 'betis', 'b', .028), ('betis', 'tapakB', 'b', .015)): UJUNG[a + n] = (KAKI[k + n][1 if a in ('lengan', 'paha') else 2], r)
    UJUNG['tapakD' + n] = (KAKI['d' + n][3] + V(0, 0, .012), .012); UJUNG['tapakB' + n] = (KAKI['b' + n][3] + V(0, 0, .016), .012); s = 1 if n == 'L' else -1; UJUNG['telinga' + n] = (V(s * .0372, .3905, .2140), .010)
for i in range(5): UJUNG[f'ekor{i}'] = (EKOR[i + 1], .013)

def bobot(v):
    D = np.empty((len(v), len(TULANG)))
    for i, (n, _, a) in enumerate(TULANG):
        b, r = UJUNG[n]; d = b - a; t = np.clip((v - a) @ d / (d @ d), 0, 1); j = np.linalg.norm(v - a - t[:, None] * d, axis=1); j = np.maximum(j - r, 0) + .0015
        if n[-1] in 'LR' and n[:7] != 'telinga': j = np.where((v[:, 0] > .004 if n[-1] == 'L' else v[:, 0] < -.004), j, j + .06); j = np.where(v[:, 1] > .232, j + (v[:, 1] - .232) * 1.2, j)
        if n.startswith('lengan') or n.startswith('paha'): j = j * 1.25 + .002
        if n.startswith('telinga'): j = np.where(v[:, 1] > .352, j, j + (.352 - v[:, 1]) * 4)
        if n == 'kepala': j = np.where(v[:, 2] < .185, j + (.185 - v[:, 2]) * 1.5, j)
        if n.startswith('ekor'): j = np.where(v[:, 2] > -.185, j + (v[:, 2] + .185) * 2, j)
        D[:, i] = j
    W = (D.min(1, keepdims=True) / D) ** 3.2; return W

def utama(keluar, target=5600):
    import fast_simplification as fs
    v, f = permukaan(); v = v - gradien(v) * jarak(v)[:, None]; print('mentah', len(v), len(f)); v, f = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=target, agg=3); v = v.astype(float); f = f.astype(np.int64)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; ok = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10; f = f[ok]; pk = np.unique(f); peta = -np.ones(len(v), int); peta[pk] = np.arange(len(pk)); v = v[pk]; f = peta[f]
    v = v - gradien(v) * np.clip(jarak(v), -.002, .002)[:, None]; n = gradien(v); arah = np.einsum('ij,ij->i', np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), n[f].mean(1)); print('segitiga', len(f), 'titik', len(v), 'arah benar', (arah > 0).mean().round(3))
    if (arah > 0).mean() < .5: f = f[:, ::-1]
    W = bobot(v); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v),) * 2).tocsr(); A.data[:] = 1; dg = np.asarray(A.sum(1)).ravel()
    for _ in range(3): W = W * .5 + (A @ W) / dg[:, None] * .5
    idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1); w /= w.sum(1, keepdims=True); wq = np.round(w * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    # arah tumbuh bulu di sikap diam: ke ekor pada badan, ke bawah pada kaki, menjauhi hidung pada kepala
    ut = np.array([NAMA[i] for i in idx[:, 0]]); ar = np.tile(V(0, -.35, -1), (len(v), 1)); kk = np.char.startswith; kaki = kk(ut, 'hasta') | kk(ut, 'tapak') | kk(ut, 'betis'); ar[kaki] = V(0, -1, -.1); ar[kk(ut, 'lengan') | kk(ut, 'paha')] = V(0, -1, -.5)
    kp = kk(ut, 'kepala') | kk(ut, 'telinga'); r = v - V(0, .314, .300); ar[kp] = r[kp] / np.linalg.norm(r[kp], axis=1, keepdims=True); tl = kk(ut, 'telinga'); ar[tl] = V(0, 1, -.1); ek = kk(ut, 'ekor'); ar[ek] = V(0, -.15, -1)
    for _ in range(6): ar = ar * .4 + (A @ ar) / dg[:, None] * .6
    ar -= n * (ar * n).sum(1, keepdims=True); ar /= np.maximum(np.linalg.norm(ar, axis=1, keepdims=True), 1e-6)
    # panjang bulu, telinga dalam, hidung dan bantalan
    pj = np.full(len(v), .62); pj[kp] = .30; pj[ek] = .95; pj[kaki] = .30; pj[tl] = .14; z, y, x = v[:, 2], v[:, 1], v[:, 0]; pj = np.where((z > .10) & (y < .29) & (y > .16), .85, pj); hd = np.exp(-(((x) / .0062) ** 2 + ((y - .3150) / .0042) ** 2 + ((z - .2885) / .0045) ** 2) * 1.0); hd = np.clip(hd * 1.6, 0, 1); pj *= 1 - hd
    for _ in range(3): pj = pj * .5 + (A @ pj) / dg * .5
    td = np.zeros(len(v))
    for s in (1, -1): l, d = telinga(v, s); td = np.maximum(td, np.clip(1 - np.abs(d) / .0014, 0, 1) * (l < .0005)); 
    pj *= 1 - .7 * td; tb = np.clip((.006 - y) / .004, 0, 1); pj *= 1 - tb
    lo, hi = v.min(0), v.max(0); pq = np.round((v - lo) / (hi - lo) * 65535).astype(np.uint16); i8 = lambda q: np.round(np.clip(q, -1, 1) * 127).astype(np.int8); u8 = lambda q: np.round(np.clip(q, 0, 1) * 255).astype(np.uint8)
    # urutkan segitiga supaya ramah tembolok, lalu tulis
    f = f[np.argsort(f.min(1), kind='stable')]; bag = [('position', pq.tobytes()), ('normal', np.c_[i8(n), np.zeros(len(v), np.int8)].tobytes()), ('aArah', np.c_[i8(ar), np.zeros(len(v), np.int8)].tobytes()), ('aBulu', np.stack([u8(pj), u8(td), u8(hd), u8(tb)], 1).tobytes()), ('skinIndex', idx.astype(np.uint8).tobytes()), ('skinWeight', wq.astype(np.uint8).tobytes()), ('index', f.astype(np.uint16).tobytes())]
    buf = b''; O = {}
    for k, b in bag: buf += b'\0' * (-len(buf) % 4); O[k] = len(buf); buf += b
    J = json.dumps(dict(n=len(v), f=len(f), lo=lo.round(6).tolist(), hi=hi.round(6).tolist(), o=O, tulang=[[n, NAMA.index(i) if i else -1, a.round(5).tolist()] for n, i, a in TULANG]), separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(keluar, 'wb').write(struct.pack('<I', len(J)) + J + buf); print(keluar, os.path.getsize(keluar))

if __name__ == '__main__': utama(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/warga/kucing.bin'))
