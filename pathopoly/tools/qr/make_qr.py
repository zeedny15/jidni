"""
Membuat QR code PATHOPOLY (PNG, SVG, dan poster siap cetak).

Pemakaian (dari folder pathopoly/):
    python3 -m venv /tmp/qrenv && /tmp/qrenv/bin/pip install segno pillow
    /tmp/qrenv/bin/python tools/qr/make_qr.py [URL]

Tanpa argumen, URL = situs GitHub Pages. Hasil ke docs/qr/.
Koreksi kesalahan level H (tahan lecet/buram), modul navy di atas putih.
"""
import os
import sys
import segno
from PIL import Image, ImageDraw, ImageFont
import glob

URL = sys.argv[1] if len(sys.argv) > 1 else "https://zeedny15.github.io/jidni/pathopoly/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "qr")
os.makedirs(OUT, exist_ok=True)
SHORT = URL.replace("https://", "").replace("http://", "").rstrip("/")
NAVY = "#0b2233"

qr = segno.make(URL, error="h", boost_error=False)
print("version", qr.version, "modules", qr.symbol_size(border=0))

# 1) QR polos (PNG besar + SVG), modul navy di atas putih, quiet zone 4 modul
qr.save(f"{OUT}/pathopoly-qr.png", scale=24, border=4, dark=NAVY, light="#ffffff")
qr.save(f"{OUT}/pathopoly-qr.svg", scale=24, border=4, dark=NAVY, light="#ffffff", xmldecl=False)

# 2) Poster: latar navy-teal, kartu putih berisi QR
def font(names, size):
    for pat in names:
        for f in glob.glob(pat):
            try:
                return ImageFont.truetype(f, size)
            except Exception:
                pass
    return ImageFont.load_default()

bold = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/**/*Bold*.ttf"]
reg = ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/**/*.ttf"]

W, H = 1600, 2000
img = Image.new("RGB", (W, H), "#071826")
d = ImageDraw.Draw(img)
# gradasi vertikal navy -> teal gelap
for y in range(H):
    t = y / H
    r = int(7 + (10 - 7) * t); g = int(24 + (74 - 24) * t * 0.9); b = int(38 + (84 - 38) * t * 0.9)
    d.line([(0, y), (W, y)], fill=(r, g, b))
# lingkaran cahaya halus
glow = Image.new("RGB", (W, H), (0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([-300, 1300, 900, 2500], fill=(20, 120, 120))
gd.ellipse([800, -400, 2000, 700], fill=(16, 90, 110))
from PIL import ImageFilter, ImageChops
glow = glow.filter(ImageFilter.GaussianBlur(220))
img = ImageChops.add(img, glow.point(lambda v: int(v * 0.55)))
d = ImageDraw.Draw(img)

def centered(text, y, f, fill):
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill)

TEAL = "#2dd4bf"
centered("PATHOPOLY", 150, font(bold, 150), "#ffffff")
centered("Learn Pathophysiology Through Play", 330, font(reg, 52), TEAL)

# kartu putih + QR
card_w = 1040
card_x = (W - card_w) // 2
card_y = 470
qr_img = Image.open(f"{OUT}/pathopoly-qr.png").convert("RGB")
qs = card_w - 90
qr_img = qr_img.resize((qs, qs), Image.NEAREST)
card_h = qs + 90
shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.rounded_rectangle([card_x, card_y + 24, card_x + card_w, card_y + card_h + 24], 64, fill=(0, 0, 0, 150))
shadow = shadow.filter(ImageFilter.GaussianBlur(30))
img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")
d = ImageDraw.Draw(img)
d.rounded_rectangle([card_x, card_y, card_x + card_w, card_y + card_h], 64, fill="#ffffff")
img.paste(qr_img, (card_x + 45, card_y + 45))

y = card_y + card_h + 80
centered("SCAN UNTUK MAIN", y, font(bold, 88), "#ffffff")
centered("Arahkan kamera HP ke kode di atas", y + 130, font(reg, 48), "#a7f3d0")
centered(SHORT, y + 215, font(bold, 46), TEAL)
centered("Papan 3D  ·  2–6 pemain  ·  22 penyakit  ·  22 kasus klinis", H - 110, font(reg, 38), "#7fb6bf")

img.save(f"{OUT}/pathopoly-qr-poster.png", optimize=True)
print("saved")
