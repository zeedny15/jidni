"""Regenerates the sample documents used by the tests.

Needs: reportlab, python-docx, python-pptx, pypdfium2, pillow, and the plates
Gray490.png / Gray498.png (Gray's Anatomy, 1918, public domain, Wikimedia Commons).
Usage: python make_fixtures.py <folder-with-plates>
"""
import io
import sys
from pathlib import Path

from docx import Document
from docx.shared import Inches
from PIL import Image as Pil
from pptx import Presentation
from pptx.util import Inches as PInches
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, Table, TableStyle

plates = Path(sys.argv[1])
here = Path(__file__).parent
W, H = A4
body = ParagraphStyle("b", fontName="Times-Roman", fontSize=11, leading=15, alignment=4)
cap = ParagraphStyle("c", fontName="Times-Italic", fontSize=9, leading=11, alignment=1)

P1 = """Sistem kardiovaskular mengalirkan darah ke seluruh jaringan melalui kerja pompa jantung. Jantung manusia memiliki empat ruang: dua atrium yang menerima darah dan dua ventrikel yang memompa darah keluar. Dinding ventrikel kiri tiga kali lebih tebal daripada ventrikel kanan karena harus melawan tahanan sirkulasi sistemik."""
P2 = """Katup atrioventrikular mencegah aliran balik dari ventrikel ke atrium saat sistol. Katup trikuspid berada di sisi kanan, sedangkan katup mitral berada di sisi kiri. Muskulus papilaris dan korda tendinea menahan daun katup agar tidak terdorong ke arah atrium ketika tekanan ventrikel meningkat."""
P3 = """Curah jantung adalah volume darah yang dipompa satu ventrikel setiap menit. Nilainya merupakan hasil kali isi sekuncup dan frekuensi denyut jantung. Pada orang dewasa saat istirahat, curah jantung berkisar lima liter per menit. Hukum Frank-Starling menyatakan bahwa peningkatan volume akhir diastolik meregangkan serat miokardium sehingga kekuatan kontraksi bertambah."""
P4 = """Gagal jantung terjadi ketika jantung tidak mampu memenuhi kebutuhan metabolik jaringan. Penurunan curah jantung mengaktifkan sistem saraf simpatis dan sistem renin-angiotensin-aldosteron. Aktivasi ini semula bersifat kompensasi, tetapi retensi natrium dan air yang menetap menambah beban awal dan memperburuk kongesti paru."""


def para(c, text, x, y, w, style=body):
    p = Paragraph(text, style)
    _, h = p.wrap(w, H)
    p.drawOn(c, x, y - h)
    return y - h


def frame(c, n):
    c.setFont("Helvetica", 8)
    c.drawString(25 * mm, H - 12 * mm, "Modul Fisiologi Kardiovaskular")
    c.drawRightString(W - 25 * mm, 10 * mm, str(n))


def build_pdf(path):
    c = canvas.Canvas(str(path), pagesize=A4)
    c.setTitle("Fisiologi Kardiovaskular")
    c.setAuthor("Contoh JARVIS")
    x, w = 25 * mm, W - 50 * mm
    # 1: chapter, figure with labels drawn over the picture
    frame(c, 1)
    c.bookmarkPage("a"); c.addOutlineEntry("BAB I Struktur Jantung", "a", 0)
    c.setFont("Helvetica-Bold", 20); c.drawString(x, H - 32 * mm, "BAB I Struktur Jantung")
    c.setFont("Helvetica-Bold", 13); c.drawString(x, H - 44 * mm, "1.1 Ruang jantung")
    y = para(c, P1, x, H - 48 * mm, w)
    img = ImageReader(str(plates / "Gray490.png"))
    iw = 90 * mm; ih = iw * 585 / 600; ix = (W - iw) / 2; iy = y - 8 * mm - ih
    c.drawImage(img, ix, iy, iw, ih)
    c.setStrokeColor(colors.red); c.setLineWidth(0.8)
    c.line(ix + 20 * mm, iy + 40 * mm, ix - 14 * mm, iy + 52 * mm)
    c.setFont("Helvetica", 9); c.setFillColor(colors.red); c.drawString(ix - 32 * mm, iy + 52 * mm, "Atrium kanan")
    c.setFillColor(colors.black); c.setStrokeColor(colors.black)
    para(c, "Gambar 1.1 Permukaan sternokostal jantung dan pembuluh besar (Gray, 1918).", x, iy - 4 * mm, w, cap)
    c.showPage()
    # 2: section and bordered table
    frame(c, 2)
    c.setFont("Helvetica-Bold", 13); c.drawString(x, H - 30 * mm, "1.2 Katup jantung")
    y = para(c, P2, x, H - 34 * mm, w)
    y = para(c, "Tabel 1.1 Perbandingan katup atrioventrikular", x, y - 8 * mm, w, cap)
    t = Table([["Katup", "Letak", "Jumlah daun"], ["Trikuspid", "Atrium kanan ke ventrikel kanan", "Tiga"], ["Mitral", "Atrium kiri ke ventrikel kiri", "Dua"]], colWidths=[40 * mm, 80 * mm, 40 * mm])
    t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.7, colors.black), ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey), ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold")]))
    tw, th = t.wrap(w, H); t.drawOn(c, x, y - 4 * mm - th)
    c.showPage()
    # 3: chapter, ruled table without verticals
    frame(c, 3)
    c.bookmarkPage("b"); c.addOutlineEntry("BAB II Curah Jantung", "b", 0)
    c.setFont("Helvetica-Bold", 20); c.drawString(x, H - 32 * mm, "BAB II Curah Jantung")
    y = para(c, P3, x, H - 40 * mm, w)
    y = para(c, "Tabel 2.1 Nilai normal hemodinamik", x, y - 8 * mm, w, cap) - 3 * mm
    rows = [("Parameter", "Nilai normal", "Satuan"), ("Curah jantung", "4,0–8,0", "L/menit"), ("Isi sekuncup", "60–100", "mL"), ("Fraksi ejeksi", "55–70", "%")]
    c.setLineWidth(1); c.line(x, y, x + w, y)
    for i, row in enumerate(rows):
        y -= 6 * mm
        c.setFont("Times-Bold" if i == 0 else "Times-Roman", 10)
        for j, cell in enumerate(row):
            c.drawString(x + 2 + j * 55 * mm, y + 1.6 * mm, cell)
        if i == 0:
            c.setLineWidth(0.5); c.line(x, y, x + w, y)
    c.setLineWidth(1); c.line(x, y, x + w, y)
    c.showPage()
    # 4: vector flowchart
    frame(c, 4)
    c.setFont("Helvetica-Bold", 13); c.drawString(x, H - 30 * mm, "2.1 Patofisiologi gagal jantung")
    y = para(c, P4, x, H - 34 * mm, w) - 10 * mm
    c.setFont("Helvetica", 9)
    steps = ["Curah jantung turun", "Aktivasi simpatis dan RAAS", "Retensi natrium dan air", "Kongesti paru"]
    for i, s in enumerate(steps):
        by = y - (i + 1) * 20 * mm
        c.roundRect(W / 2 - 32 * mm, by, 64 * mm, 11 * mm, 4)
        c.drawCentredString(W / 2, by + 4 * mm, s)
        if i:
            top = by + 11 * mm
            c.line(W / 2, top + 9 * mm, W / 2, top + 1 * mm)
            p = c.beginPath(); p.moveTo(W / 2 - 1.5 * mm, top + 2 * mm); p.lineTo(W / 2 + 1.5 * mm, top + 2 * mm); p.lineTo(W / 2, top); p.close(); c.drawPath(p, fill=1)
    para(c, "Gambar 2.1 Alur patofisiologi gagal jantung.", x, y - 5 * 20 * mm + 14 * mm, w, cap)
    c.save()


def build_scan(source, path):
    import pypdfium2 as pdfium
    pages = []
    for page in list(pdfium.PdfDocument(str(source)))[:2]:
        image = page.render(scale=200 / 72).to_pil().convert("L")
        buffer = io.BytesIO(); image.save(buffer, "JPEG", quality=70)
        pages.append(Pil.open(io.BytesIO(buffer.getvalue())))
    pages[0].save(path, "PDF", save_all=True, append_images=pages[1:], resolution=200)
    pages[0].save(here / "scan.jpg", quality=60)


def build_docx(path):
    d = Document()
    d.core_properties.title = "Histologi Otot"
    d.add_heading("Otot Jantung", 1); d.add_paragraph(P1)
    d.add_picture(str(plates / "Gray498.png"), width=Inches(3)); d.add_paragraph("Gambar 1. Serabut otot jantung.")
    d.add_heading("Perbandingan", 2); d.add_paragraph("Tabel 1. Jenis otot")
    t = d.add_table(rows=3, cols=2)
    for r, row in enumerate([("Jenis", "Ciri"), ("Rangka", "Banyak inti di tepi"), ("Jantung", "Diskus interkalaris")]):
        for c, cell in enumerate(row):
            t.cell(r, c).text = cell
    d.add_heading("Otot Polos", 1); d.add_paragraph(P2)
    d.save(path)


def build_pptx(path):
    p = Presentation()
    s = p.slides.add_slide(p.slide_layouts[1]); s.shapes.title.text = "Siklus Jantung"
    s.placeholders[1].text = "Sistol: ventrikel berkontraksi\nDiastol: ventrikel mengisi"
    s.notes_slide.notes_text_frame.text = "Tekankan hubungan dengan bunyi jantung."
    s = p.slides.add_slide(p.slide_layouts[5]); s.shapes.title.text = "Anatomi Jantung"
    s.shapes.add_picture(str(plates / "Gray490.png"), PInches(1), PInches(1.8), PInches(4))
    p.save(path)


build_pdf(here / "kardio.pdf")
build_scan(here / "kardio.pdf", here / "scan.pdf")
build_docx(here / "otot.docx")
build_pptx(here / "siklus.pptx")
