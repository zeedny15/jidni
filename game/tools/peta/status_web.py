"""Dijalankan setelah olah.py: nama dan status gedung yang fotonya ditemukan di internet.

Sumber: situs resmi UPN "Veteran" Jawa Timur dan tur virtualnya (lihat DAFTAR_FOTO_KURANG.md).
Hanya nama, status foto, dan keterangan yang diubah. Tapak dan tinggi tetap dari data peta.
"""
import json, pathlib

BERKAS = pathlib.Path(__file__).parents[2] / 'src/data/kampus.json'
WEB = {
    5: dict(nama='Teknik Kimia', khusus='tekkim', ket='dimodelkan dari foto udara'),
    7: dict(nama='Fakultas Hukum', khusus='hukum'),
    9: dict(nama='FIK II (Fakultas Ilmu Komputer)', khusus='fik2'),
    10: dict(nama='FISIP II', khusus='fisip2'),
    12: dict(nama='Asrama Putri UPN', khusus='asrama'),
    13: dict(nama='Techno Park (Gedung Teknologi Tepat Guna)', khusus='techno'),
    14: dict(khusus='blokhukum', ket='di utara Fakultas Hukum'),
    16: dict(nama='FISIP I', foto='belum'),
    19: dict(nama='FIK I Giri Santika (Fakultas Ilmu Komputer)', khusus='fik1'),
    21: dict(khusus='los', ket='hanya terlihat dari udara'),
}
d = json.loads(BERKAS.read_text())
for g in d['gedung']:
    if g['id'] in WEB: g.update({'foto': 'sebagian', **WEB[g['id']]})
BERKAS.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
