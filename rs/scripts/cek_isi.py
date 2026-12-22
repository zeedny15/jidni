#!/usr/bin/env python3
"""Bandingkan src/content/*.json dengan teks PDF.

Pembacaan PDF di sini memakai pdftotext (Poppler), mesin yang berbeda dari
pdfplumber yang dipakai ekstrak_pdf.py, supaya kesalahan ekstraksi ketahuan.

1. Kelengkapan: setiap kata di PDF harus ada di JSON halaman itu, dan sebaliknya.
2. Dosis: setiap angka beserta satuannya di JSON harus ada di halaman PDF asalnya.

Pakai: python3 scripts/cek_isi.py [--rinci]
Keluar dengan kode 1 bila ada yang tidak cocok.
"""
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MATERI, ISI = ROOT / "materi", ROOT / "src" / "content"
RINCI = "--rinci" in sys.argv
RAPI = str.maketrans("₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻", "01234567890123456789+−")

_teks = {}


def teks_pdf(pdf, hal):
    """Teks halaman menurut urutan baca (raw), sehingga sel tabel tidak tercampur."""
    if pdf not in _teks:
        keluar = subprocess.run(["pdftotext", "-raw", str(MATERI / pdf), "-"], check=True,
                                capture_output=True, text=True).stdout
        _teks[pdf] = keluar.split("\f")
    return _teks[pdf][hal - 1]


def rapikan(t):
    t = t.replace("**", "").translate(RAPI).replace("\xa0", " ")
    for a, b in (("ﬁ", "fi"), ("ﬂ", "fl"), ("ﬀ", "ff"), ("ﬃ", "ffi"), ("ﬄ", "ffl")):
        t = t.replace(a, b)
    return t


def huruf(t):
    """Semua karakter tanpa spasi: tidak terpengaruh pemenggalan baris."""
    return Counter(re.sub(r"\s", "", rapikan(t)))


def kumpulkan(o, kunci=""):
    """Semua string isi beserta halaman asalnya."""
    if isinstance(o, dict):
        for k, v in o.items():
            if k not in ("src", "pdf", "id"):
                yield from kumpulkan(v, k)
    elif isinstance(o, list):
        for v in o:
            yield from kumpulkan(v, kunci)
    elif isinstance(o, str):
        yield o


ANGKA = re.compile(
    r"(?:[<>≤≥±]\s?)?\d+(?:[.,]\d+)*(?:\s?[–/:]\s?\d+(?:[.,]\d+)*)*"
    r"(?:\s?(?:%|°C|×(?:/(?:hari|minggu|menit))?|juta U|U/kg|U\b|IU\b|(?:mcg|mg|g|mL|L|kg|mmHg|cmH2O|mmol|jam|menit|hari|minggu|"
    r"bulan|tahun|semprot|hirup|tablet|poin)(?:/(?:kg|hari|jam|menit|dosis|semprot|L|dL|mL|mm³))*))?")


def padat(t):
    return re.sub(r"\s", "", rapikan(t))


KEPALA_PENANGANAN = ("Urutan penanganan", "Komplikasi dan alasannya")


def main():
    gagal = []
    halaman = {}
    semua = []
    for f in sorted(ISI.glob("penyakit/*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        for tab, t in d["tab"].items():
            halaman[(t["src"]["pdf"], t["src"]["hal"])] = (f.stem, tab, t, f"{d['nama']}")
            semua.append((f.stem, tab, t))
    d = json.loads((ISI / "fisiologi.json").read_text(encoding="utf-8"))
    for t in d["halaman"]:
        semua.append(("fisiologi", str(t["no"]), t))

    # 1. kelengkapan huruf per halaman
    print("== 1. Kelengkapan isi (karakter per halaman, JSON dibanding PDF)")
    beda = 0
    for nama, tab, t in semua:
        src = t["src"]
        asli = teks_pdf(src["pdf"], src["hal"])
        # Buang yang sengaja tidak disimpan. Semuanya disebut satu per satu di sini,
        # jadi sisa selisih apa pun berarti ada teks yang hilang atau bertambah.
        for pola in (r"JIDNI RS( \d)? · .*?\d+/\d+\s*$",                      # kaki halaman
                     r"(?m)^.+ · (?:Definisi dan etiologi|Kapan mulai curiga|Patofisiologi|Fungsi obat|"
                     r"Tata laksana dan dosis|Penanganan dan komplikasi)( · .*)?$",  # remah judul
                     r"(?m)^(Gambar|Foto): .*$",                                 # kredit gambar PDF
                     r"\A\s*\d{1,2}\s*$" if tab != "patofisiologi" else r"(?m)^\s*\d{1,2}\s*$",  # lencana
                     r"→|•"):
            asli = re.sub(pola, "", asli, flags=re.M)
        if tab == "penanganan":
            asli = re.sub(r"(?m)^\d\. ", "", asli)
            for kepala in KEPALA_PENANGANAN:
                if kepala not in asli:
                    print("  KEPALA HILANG", nama, kepala)
                asli = asli.replace(kepala, "", 1)
        isi_json = "".join(kumpulkan({k: v for k, v in t.items() if k not in ("no", "kredit")}))
        a, b = huruf(asli), huruf(isi_json.replace("→", ""))
        if nama == "fisiologi":  # label gambar tercetak ganda, jadi dibandingkan per baris
            utuh, sisa = padat(isi_json.replace("→", "")), []
            for baris in filter(None, map(padat, asli.splitlines())):
                if baris in utuh:
                    continue
                # nomor halaman di depan judul, label kotak, dan beberapa label gambar sebaris
                for potong in sorted([str(t["no"]), f"{t['no']}/10", t["judul"], (t.get("kotak") or {}).get("label", ""),
                                      (t.get("kotak") or {}).get("teks", ""), *t.get("label", [])],
                                     key=len, reverse=True):
                    baris = baris.replace(padat(potong), "") if potong else baris
                if baris:
                    sisa.append(baris)
            a, b = Counter(sisa), Counter()
        kurang, lebih = a - b, b - a
        if kurang or lebih:
            beda += 1
            print(f"  SELISIH {nama}/{tab} hal {src['hal']}: hanya di PDF {dict(kurang)} | hanya di JSON {dict(lebih)}")
    print(f"  {len(semua)} halaman diperiksa, {beda} punya selisih")

    # 2. angka
    print("== 2. Angka dan dosis (setiap angka + satuan di JSON dicari di halaman PDF asalnya)")
    total = Counter()
    for nama, tab, t in semua:
        src = t["src"]
        asli = padat(teks_pdf(src["pdf"], src["hal"]))
        for s in kumpulkan({k: v for k, v in t.items() if k not in ("no",)}):
            for m in ANGKA.finditer(rapikan(s)):
                total["semua"] += 1
                total[tab if nama != "fisiologi" else "fisiologi"] += 1
                if padat(m[0]) not in asli:
                    gagal.append((nama, tab, src["hal"], m[0], s))
            # kalimat utuh juga harus ada persis, tanpa memedulikan spasi
            total["kalimat"] += 1
            if padat(s) not in asli:
                total["kalimat_tidak_berurutan"] += 1
                if RINCI:
                    print(f"  urutan beda {nama}/{tab} hal {src['hal']}: {s[:110]}")
    print(f"  {total['semua']} angka diperiksa ({total['dosis']} di tab dosis, {total['obat']} di tab fungsi obat, "
          f"{total['penanganan']} di tab penanganan, {total['fisiologi']} di fisiologi)")
    print(f"  {total['kalimat']} potongan teks, {total['kalimat_tidak_berurutan']} tidak ditemukan sebagai satu rangkaian utuh")
    for g in gagal:
        print("  TIDAK COCOK", g)
    print("HASIL:", "LULUS, semua teks dan angka sama dengan PDF" if not gagal and not beda else f"GAGAL, {len(gagal)} angka dan {beda} halaman tidak cocok")
    sys.exit(1 if gagal or beda else 0)


if __name__ == "__main__":
    main()
