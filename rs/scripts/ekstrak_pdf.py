#!/usr/bin/env python3
"""Ekstrak isi 5 PDF JIDNI RS menjadi JSON terstruktur di src/content/.

PDF sumber bertanda struktur (tagged), jadi teks dibaca lewat pohon struktur
(H1, P, L, Table, ...) dan bukan ditebak dari posisi kolom. Teks tidak diubah:
hanya pemenggalan baris yang disambung kembali, subskrip/superskrip ditandai,
dan bagian tebal ditandai dengan **...**.

Setiap butir menyimpan sumbernya: {"pdf": <nama berkas>, "hal": <nomor halaman>}.

Pakai:  python3 scripts/ekstrak_pdf.py
Butuh:  pip install pdfplumber
"""
import json
import logging
import re
import sys
from pathlib import Path

import pdfplumber

logging.disable(logging.CRITICAL)

ROOT = Path(__file__).resolve().parent.parent
MATERI = ROOT / "materi"
OUT = ROOT / "src" / "content"

PDF = {
    0: "JIDNI RS 0 - Fisiologi Pernapasan.pdf",
    1: "JIDNI RS 1 - Infeksi Napas Atas.pdf",
    2: "JIDNI RS 2 - Infeksi Napas Bawah.pdf",
    3: "JIDNI RS 3 - Obstruksi dan Aspirasi.pdf",
    4: "JIDNI RS 4 - Gagal Napas dan Infeksi Berat.pdf",
}

# id ringkas untuk URL dan nama berkas; urutannya sama dengan urutan di PDF
SLUG = {
    1: ["influenza", "faringitis", "tonsilitis", "laringitis", "difteri"],
    2: ["bronkitis", "pertusis", "bronkiolitis", "pneumonia", "tb-paru"],
    3: ["asma", "status-asmatikus", "ppok", "aspirasi-benda-asing", "pneumonia-aspirasi"],
    4: ["ards", "edema-paru", "efusi-pleura", "sars", "flu-burung"],
}

TAB = ["definisi", "curiga", "patofisiologi", "obat", "dosis", "penanganan"]
TAB_JUDUL = {
    "definisi": "Definisi dan etiologi",
    "curiga": "Kapan mulai curiga",
    "patofisiologi": "Patofisiologi",
    "obat": "Fungsi obat",
    "dosis": "Tata laksana dan dosis",
    "penanganan": "Penanganan dan komplikasi",
}
SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")
SUP = str.maketrans("0123456789+-−", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻")


class Halaman:
    """Satu halaman PDF: karakter dikelompokkan menurut MCID, plus pohon struktur."""

    def __init__(self, page):
        self.page = page
        self.per_mcid = {}
        for c in page.chars:
            self.per_mcid.setdefault(c.get("mcid"), []).append(c)
        self._isi_ligatur()
        self.pohon = page.structure_tree

    def _isi_ligatur(self):
        """Skia menaruh ligatur (fi, fl) di luar MCID. Sisipkan kembali ke potongan
        teks sebelumnya menurut urutan karakter di berkas."""
        akhir = None
        for c in self.page.chars:
            m = c.get("mcid")
            if m is None:
                if akhir is not None:
                    c["_ikut"] = akhir
            else:
                akhir = m
        for c in self.per_mcid.get(None, []):
            if "_ikut" in c:
                self.per_mcid[c["_ikut"]].append(c)

    def chars(self, node):
        hasil = []
        for m in node.get("mcids", []):
            hasil += self.per_mcid.get(m, [])
        for a in node.get("children", []):
            hasil += self.chars(a)
        return hasil


# DM Sans adalah font variabel, jadi nama font tebal dan biasa sama. Penanda tebal
# di PDF selalu disertai warna aksen, dan warna itulah yang dipakai di sini.
WARNA_TEBAL = {(0.5412, 0.1059, 0.1922), (1.0, 0.851, 0.6824)}
LIGATUR = {"\ufb00": "ff", "\ufb01": "fi", "\ufb02": "fl", "\ufb03": "ffi", "\ufb04": "ffl"}


def warna(c):
    w = c.get("non_stroking_color") or ()
    return tuple(round(v, 4) for v in w) if isinstance(w, (tuple, list)) else w


def rakit(chars, tandai_tebal=True):
    """Gabungkan karakter menjadi teks. Pindah baris menjadi spasi, kecuali setelah
    tanda hubung atau garis miring di ujung baris."""
    chars = [c for c in chars if c["text"]]
    if not chars:
        return ""
    ukuran = max((c["size"] for c in chars if c["text"].strip()), default=chars[0]["size"])
    potong = []  # [teks, tebal]
    prev = None
    for c in chars:
        t = c["text"].replace("\xa0", " ")
        t = LIGATUR.get(t, t)
        kecil = c["size"] < ukuran * 0.8
        if kecil and t.strip():
            naik = prev is not None and c["bottom"] < prev["bottom"] - ukuran * 0.25
            t = t.translate(SUP if naik else SUB)
        if prev is not None and not kecil and not prev["_kecil"]:
            baris_baru = c["top"] > prev["top"] + ukuran * 0.6
            if baris_baru:
                ujung = potong[-1][0][-1:] if potong else ""
                if ujung and not ujung.isspace() and not t.isspace() and ujung not in "-–/":
                    potong.append([" ", potong[-1][1]])
        elif prev is not None and c["top"] > prev["bottom"]:
            if not t.isspace():
                potong.append([" ", False])
        c["_kecil"] = kecil
        prev = c
        potong.append([t, warna(c) in WARNA_TEBAL])
    gabung = []
    for t, b in potong:
        if gabung and gabung[-1][1] == b:
            gabung[-1][0] += t
        else:
            gabung.append([t, b])
    teks = ""
    for t, b in gabung:
        if b and tandai_tebal and t.strip():
            kiri = t[: len(t) - len(t.lstrip())]
            kanan = t[len(t.rstrip()):]
            teks += f"{kiri}**{t.strip()}**{kanan}"
        else:
            teks += t
    return re.sub(r"[ \t]+", " ", teks).strip()


def telusur(node):
    yield node
    for a in node.get("children", []):
        yield from telusur(a)


def butir(teks, src, **lain):
    return {"teks": teks, **lain, "src": src}


def ada_isi(chars):
    return any(c["text"].strip() for c in chars)


def daun(h):
    """Elemen bermakna di halaman, berurutan. Isi H1/P/L/Table/Em tidak dipecah lagi."""
    utuh = {"H1", "H2", "H3", "P", "L", "Table", "Em"}

    def jalan(n):
        if n["type"] in utuh:
            yield n["type"], n
            return
        if n.get("mcids"):
            cs = h.chars({"mcids": n["mcids"]})
            if ada_isi(cs):
                yield "Teks", {"type": "Teks", "mcids": n["mcids"], "children": n.get("children", [])}
                return
        for a in n.get("children", []):
            yield from jalan(a)

    yield from jalan(h.pohon[0])


def tanpa_ganda(cs, lihat):
    """Label pada gambar di PDF dicetak dua kali di titik yang sama (garis tepi + isi)."""
    hasil = []
    for c in cs:
        if not any(t == c["text"] and abs(x - c["x0"]) < 1 and abs(y - c["top"]) < 1 for t, x, y in lihat):
            lihat.append((c["text"], c["x0"], c["top"]))
            hasil.append(c)
    return hasil


def gabung_label(lepas):
    """Potongan teks lepas yang bersambung di satu baris, atau turun ke baris berikutnya
    dalam blok yang sama, digabung lagi menjadi satu kalimat (mis. H₂O ⇌ H₂CO₃)."""
    grup, lihat = [], []
    for cs, _, c0 in lepas:
        cs = tanpa_ganda(cs, lihat)
        if not ada_isi(cs):
            continue
        if grup:
            z = [c for c in grup[-1] if c["text"].strip()][-1]
            kiri = min(c["x0"] for c in grup[-1])
            besar = max(c["size"] for c in grup[-1])
            tinggi_dekat = abs(c0["top"] - z["top"]) < besar * 0.75 and -1 < c0["x0"] - z["x1"] < besar * 0.6
            turun = 0 < c0["top"] - z["top"] < besar * 1.8 and abs(c0["x0"] - kiri) < 2 \
                and abs(c0["size"] - besar) < 0.1 and (besar > 11.5 or c0["text"].islower())
            sambung = z["text"] == "," or c0["text"] == "⇌"
            if tinggi_dekat or turun or sambung:
                grup[-1] += cs
                continue
        grup.append(cs)
    # "(miskin O₂)₂": angka kecil dari cetakan kedua label gambar terselip di belakang kurung
    return [polos(rakit(g)).replace("O₂)₂", "O₂)") for g in grup]


def baca_tabel(h, node, src):
    kepala, baris = [], []
    for tr in node["children"]:
        if tr["type"] != "TR":  # THead/TBody
            k, b = baca_tabel(h, tr, src)
            kepala, baris = kepala or k, baris + b
            continue
        sel = [rakit(h.chars(td), tandai_tebal=td["type"] != "TH") for td in tr["children"]]
        if tr["children"] and all(td["type"] == "TH" for td in tr["children"]):
            kepala = sel
        else:
            baris.append({"sel": sel, "src": src})
    return kepala, baris


def baca_daftar(h, node, src):
    hasil = []
    for li in node["children"]:
        isi = {"children": [a for a in li["children"] if a["type"] != "Lbl"]}
        hasil.append(butir(rakit(h.chars(isi)), src))
    return hasil


def polos(t):
    return t.replace("**", "")


def baca_umum(h, src):
    """Urai satu halaman menjadi potongan umum yang lalu disusun per jenis tab."""
    r = {"judul": "", "remah": "", "paragraf": [], "bagian": [], "tabel": [], "kotak": None,
         "keterangan": [], "acuan": "", "kredit": "", "lepas": []}
    kotak_label = None
    h3 = None
    for jenis, n in daun(h):
        cs = h.chars(n)
        if not ada_isi(cs):
            continue
        c0 = next(c for c in cs if c["text"].strip())
        teks = rakit(cs)
        ukuran = round(c0["size"], 1)
        poppins = "Poppins" in c0["fontname"]
        if jenis == "Teks" and poppins and ukuran > 17 and teks.strip("* ").isdigit():
            continue  # lencana nomor di kiri atas judul
        if jenis == "H1":
            r["judul"] = polos(teks)
        elif jenis == "Em":
            kotak_label = polos(teks)
            r["kotak"] = {"label": kotak_label, "_c": []}
        elif jenis == "H3":
            h3 = {"judul": polos(teks), "isi": [], "_x": c0["x0"], "_top": c0["top"]}
            r["bagian"].append(h3)
        elif jenis == "L":
            h3["isi"] += baca_daftar(h, n, src)
        elif jenis == "Table":
            k, b = baca_tabel(h, n, src)
            r["tabel"].append({"kepala": k, "baris": b})
        elif jenis == "P":
            if h3 is not None and h3["judul"].startswith("Rujuk"):
                h3["isi"].append(butir(teks, src))
            else:
                r["paragraf"].append(butir(teks, src))
        elif kotak_label and re.fullmatch(r"[\d+−]{1,2}", polos(teks)):
            r["kotak"]["_c"] += cs  # subskrip di dalam kotak, mis. SpO₂
        elif re.fullmatch(r"[\d+−]{1,2}", polos(teks)) and not poppins:
            r["lepas"].append((cs, teks, c0))  # subskrip atau superskrip
        elif ukuran < 8.5:
            t = polos(teks)
            if t.startswith("Acuan"):
                r["acuan"] = t
            elif t.startswith("Gambar"):
                r["kredit"] = t
        elif kotak_label:
            r["kotak"]["_c"] += cs
        elif poppins and " · " in teks and not r["judul"]:
            r["remah"] = polos(teks)
        elif abs(ukuran - 10.1) < 0.15 and not poppins and warna(c0) == (0.4196, 0.2902, 0.298):
            r["keterangan"].append(butir(polos(teks), src))
        else:
            r["lepas"].append((cs, teks, c0))
    if r["kotak"]:
        r["kotak"] = butir(rakit(r["kotak"].pop("_c")), src, label=r["kotak"]["label"])
    return r


def bersih(d):
    return {k: v for k, v in d.items() if v not in (None, "", [], {})}


def langkah_patofisiologi(r, src):
    """Kartu 1-5: nomor, H3, lalu teks. Potongan teks dimasukkan ke kartu menurut kolom x."""
    kolom = [b["_x"] for b in r["bagian"]]
    isi = [[] for _ in kolom]
    for cs, t, c0 in r["lepas"]:
        if "→" in t or (t.strip("* ").isdigit() and "Poppins" in c0["fontname"]):
            continue  # panah dan nomor kartu; subskrip (O₂) memakai DM Sans dan tetap ikut
        kiri = min(c["x0"] for c in cs if c["text"].strip())
        isi[max(i for i, x in enumerate(kolom) if x <= kiri + 6)] += cs
    assert len(kolom) == 5 and all(isi), (src, kolom)
    return [{"no": i + 1, "judul": b["judul"], "teks": rakit(isi[i]), "src": src}
            for i, b in enumerate(r["bagian"])]


def baris_obat(r, src):
    """Tabel tiga kolom yang di PDF berupa kotak lepas: masalah -> obat -> alasan."""
    lepas = [x for x in r["lepas"] if "→" not in x[1]]
    kepala = [x for x in lepas if "Poppins" in x[2]["fontname"] and abs(x[2]["size"] - 10.5) < 0.2
              and x[2]["top"] < 130 and polos(x[1]) in ("Masalah pasien", "Maka diberi", "Kenapa dan apa gunanya")]
    assert len(kepala) == 3, (src, [k[1] for k in kepala])
    xs = [k[2]["x0"] for k in kepala]
    baris, kol_lalu = [], 2
    for cs, _, c0 in lepas:
        if any(c0 is k[2] for k in kepala):
            continue
        kiri = min(c["x0"] for c in cs if c["text"].strip())
        kol = 2 if kiri >= xs[2] - 4 else 1 if kiri >= xs[1] - 4 else 0
        if kol == 0 and kol_lalu != 0:
            baris.append([[], [], []])
        baris[-1][kol] += cs
        kol_lalu = kol
    hasil = []
    for b in baris:
        m, o, a = rakit(b[0]), rakit(b[1], False), rakit(b[2])
        assert m and o and a, (src, m, o, a)
        hasil.append({"masalah": m, "obat": o, "alasan": a, "src": src})
    return [polos(k[1]) for k in kepala], hasil


def susun_tab(tab, h, src):
    r = baca_umum(h, src)
    t = {"judul": r["judul"], "src": src}
    if tab == "patofisiologi":
        t["langkah"] = langkah_patofisiologi(r, src)
        t["paragraf"] = r["paragraf"]
    elif tab == "obat":
        t["kepala"], t["baris"] = baris_obat(r, src)
    elif tab == "dosis":
        t["pengantar"] = r["paragraf"]
        t["kepala"], t["baris"] = r["tabel"][0]["kepala"], r["tabel"][0]["baris"]
    elif tab == "penanganan":
        for b in r["bagian"]:
            if b["judul"] == "Urutan penanganan":
                t["urutan"] = b["isi"]
            elif b["judul"].startswith("Rujuk"):
                t["rujuk"] = {"judul": b["judul"], "isi": b["isi"]}
        t["komplikasi"] = [{"nama": polos(b["sel"][0]), "alasan": b["sel"][1], "src": src}
                           for b in r["tabel"][0]["baris"]]
    else:
        t["paragraf"] = r["paragraf"]
        t["bagian"] = [{"judul": b["judul"], "isi": b["isi"]} for b in r["bagian"]]
    if tab not in ("obat", "patofisiologi") and r["lepas"]:
        sisa = [x[1] for x in r["lepas"] if not x[1].strip("* ").isdigit()]
        assert not sisa, (src, sisa)
    t["kotak"], t["keterangan"], t["acuan"] = r["kotak"], r["keterangan"], r["acuan"]
    return bersih(t), r["remah"]


def sampul(h, src):
    """Halaman 1: pengantar, lalu nomor, nama penyakit, dan SKDI."""
    r = baca_umum(h, src)
    teks = [polos(x[1]) for x in r["lepas"]]
    daftar = []
    for i, t in enumerate(teks):
        m = re.match(r"SKDI (\d[AB]?) · hal\. (\d+)–(\d+)$", t)
        if m:
            daftar.append({"nama": teks[i - 1], "skdi": m[1], "hal": [int(m[2]), int(m[3])]})
    besar = [polos(x[1]) for x in r["lepas"] if x[2]["size"] > 15]
    assert len(daftar) == 5, (src, teks)
    return {"judul": besar[1] if len(besar) > 1 else "", "pengantar": r["paragraf"][0],
            "peringatan": r["paragraf"][-1]}, daftar


def tulis(nama, data):
    OUT.mkdir(parents=True, exist_ok=True)
    f = OUT / nama
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main():
    hilang = [n for n in PDF.values() if not (MATERI / n).exists()]
    if hilang:
        sys.exit("PDF tidak ditemukan di materi/: " + ", ".join(hilang))

    indeks = {"modul": [], "penyakit": [], "fisiologi": []}

    pdf = pdfplumber.open(MATERI / PDF[0])
    fisio = []
    for hal, page in enumerate(pdf.pages, 1):
        src = {"pdf": PDF[0], "hal": hal}
        h = Halaman(page)
        r = baca_umum(h, src)
        label = [t for t in gabung_label(r["lepas"]) if not re.fullmatch(r"\d+(/10)?", t)]
        label = list(dict.fromkeys(label))
        item = bersih({"no": hal, "judul": r["judul"] or "Fisiologi Pernapasan", "src": src,
                       "paragraf": r["paragraf"], "tabel": r["tabel"], "kotak": r["kotak"],
                       "keterangan": r["keterangan"], "kredit": r["kredit"], "label": label})
        fisio.append(item)
        indeks["fisiologi"].append({"no": hal, "judul": item["judul"]})
    tulis("fisiologi.json", {"pdf": PDF[0], "halaman": fisio})

    for m in range(1, 5):
        pdf = pdfplumber.open(MATERI / PDF[m])
        modul, daftar = sampul(Halaman(pdf.pages[0]), {"pdf": PDF[m], "hal": 1})
        indeks["modul"].append({"no": m, "pdf": PDF[m], **modul})
        for urut, d in enumerate(daftar):
            slug = SLUG[m][urut]
            data = {"id": slug, "nama": d["nama"], "skdi": d["skdi"], "modul": m, "urut": urut + 1,
                    "pdf": PDF[m], "hal": d["hal"], "tab": {}}
            for i, tab in enumerate(TAB):
                hal = d["hal"][0] + i
                isi, remah = susun_tab(tab, Halaman(pdf.pages[hal - 1]), {"pdf": PDF[m], "hal": hal})
                assert remah.startswith(f"{d['nama']} · {TAB_JUDUL[tab]}"), (slug, tab, remah)
                data["tab"][tab] = isi
            tulis(f"penyakit/{slug}.json", data)
            indeks["penyakit"].append({k: data[k] for k in ("id", "nama", "skdi", "modul", "urut", "hal")}
                                      | {"ringkas": data["tab"]["definisi"]["judul"]})
    tulis("indeks.json", indeks)
    print(f"Selesai: {len(indeks['penyakit'])} penyakit, {len(fisio)} halaman fisiologi -> {OUT}")


if __name__ == "__main__":
    main()
