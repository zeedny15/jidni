"""Builds assets/samples/sistem-pernapasan.pdf, the example document offered inside JARVIS and used by the tests.

Text and diagrams were written for this project. The anatomical plates 961, 972 and 974 come from
Gray's Anatomy (1918), public domain, via Wikimedia Commons.
Needs: reportlab. Usage: python scripts/samples/sistem_pernapasan.py
"""
from pathlib import Path

from reportlab.graphics.shapes import Drawing, Line, Path as Curve, Polygon, Rect, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import BaseDocTemplate, Frame, Image, KeepTogether, PageBreak, PageTemplate, Paragraph, Spacer, Table, TableStyle

root = Path(__file__).resolve().parents[2]
plates = Path(__file__).parent / "plates"
for name in ["IBMPlexSerif-Regular", "IBMPlexSerif-Italic", "IBMPlexSerif-SemiBold", "IBMPlexSans-Regular", "IBMPlexSans-SemiBold"]:
    pdfmetrics.registerFont(TTFont(name, str(root / "assets/fonts" / f"{name}.ttf")))
pdfmetrics.registerFontFamily("IBMPlexSerif-Regular", normal="IBMPlexSerif-Regular", bold="IBMPlexSerif-SemiBold", italic="IBMPlexSerif-Italic", boldItalic="IBMPlexSerif-SemiBold")

W, H = A4
INK, SOFT, BLUE = colors.HexColor("#22262b"), colors.HexColor("#5c636c"), colors.HexColor("#2b6f93")
body = ParagraphStyle("body", fontName="IBMPlexSerif-Regular", fontSize=10.3, leading=15.1, textColor=INK, spaceAfter=6.5, allowWidows=0, allowOrphans=0)
h1 = ParagraphStyle("h1", fontName="IBMPlexSans-SemiBold", fontSize=20, leading=25, textColor=INK, spaceAfter=10, keepWithNext=1)
h2 = ParagraphStyle("h2", fontName="IBMPlexSans-SemiBold", fontSize=13, leading=17, textColor=INK, spaceBefore=8, spaceAfter=5, keepWithNext=1)
caption = ParagraphStyle("caption", fontName="IBMPlexSans-Regular", fontSize=8.6, leading=11.5, textColor=SOFT, alignment=1, spaceBefore=4, spaceAfter=10)
tablecap = ParagraphStyle("tablecap", parent=caption, spaceBefore=6, spaceAfter=4)
cell = ParagraphStyle("cell", fontName="IBMPlexSans-Regular", fontSize=8.7, leading=11.6, textColor=INK)
head = ParagraphStyle("head", parent=cell, fontName="IBMPlexSans-SemiBold")
formula = ParagraphStyle("formula", parent=body, alignment=1, spaceBefore=2, spaceAfter=9)
TITLE = "Sistem Pernapasan: Struktur, Fisiologi, Patologi, dan Penyakit"


class Doc(BaseDocTemplate):
    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph) and flowable.style.name in ("h1", "h2"):
            key = f"s{self.marks}"
            self.marks += 1
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(flowable.getPlainText(), key, 0 if flowable.style.name == "h1" else 1)


def furniture(c, doc):
    c.setFont("IBMPlexSans-Regular", 8)
    c.setFillColor(SOFT)
    c.drawString(25 * mm, H - 13 * mm, "Sistem Pernapasan")
    c.drawRightString(W - 25 * mm, 11 * mm, str(doc.page))


story = []
P = lambda text: story.append(Paragraph(text, body))
S = lambda text: story.append(Paragraph(text, h2))
F = lambda text: story.append(Paragraph(text, formula))


def chapter(text):
    if story:
        story.append(PageBreak())
    story.append(Paragraph(text, h1))


def plate(name, height, text):
    w, h = ImageReader(str(plates / name)).getSize()
    story.append(KeepTogether([Image(str(plates / name), width=height * w / h, height=height), Paragraph(text, caption)]))


def drawing(d, text):
    d.hAlign = "CENTER"
    story.append(KeepTogether([d, Paragraph(text, caption)]))


def table(text, rows, widths):
    t = Table([[Paragraph(c, head if i == 0 else cell) for c in row] for i, row in enumerate(rows)], colWidths=[w * mm for w in widths], repeatRows=1)
    t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.6, colors.HexColor("#8b929a")), ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eceff1")), ("VALIGN", (0, 0), (-1, -1), "TOP"), ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)]))
    story.append(KeepTogether([Paragraph(text, tablecap), t, Spacer(1, 10)]))


def label(d, x, y, text, size=8.4, anchor="middle", color=INK):
    d.add(String(x, y, text, fontName="IBMPlexSans-Regular", fontSize=size, textAnchor=anchor, fillColor=color))


def flow(steps, width=300, box=30, gap=17):
    height = len(steps) * box + (len(steps) - 1) * gap + 2
    d = Drawing(width, height)
    for i, step in enumerate(steps):
        y = height - 1 - (i + 1) * box - i * gap
        d.add(Rect(1, y, width - 2, box, rx=6, ry=6, fillColor=colors.HexColor("#f4f6f7"), strokeColor=BLUE, strokeWidth=0.9))
        label(d, width / 2, y + box / 2 - 3, step, 8.8)
        if i:
            top = y + box
            d.add(Line(width / 2, top + gap, width / 2, top + 5, strokeColor=INK, strokeWidth=0.9))
            d.add(Polygon([width / 2 - 3.5, top + 6, width / 2 + 3.5, top + 6, width / 2, top], fillColor=INK, strokeColor=INK, strokeWidth=0.4))
    return d


def saturation(p):
    """Severinghaus (1979): saturation of haemoglobin in percent at a PO2 in mmHg."""
    return 0 if p <= 0 else 100 / (1 + 23400 / (p**3 + 150 * p))


def dissociation():
    d = Drawing(330, 205)
    x = lambda p: 40 + p * 2.75
    y = lambda s: 32 + s * 1.6
    for s in range(0, 101, 20):
        d.add(Line(x(0), y(s), x(100), y(s), strokeColor=colors.HexColor("#d9dde1"), strokeWidth=0.6))
        label(d, x(0) - 6, y(s) - 3, str(s), 8, "end")
    for p in range(0, 101, 20):
        label(d, x(p), y(0) - 12, str(p), 8)
    d.add(Line(x(0), y(0), x(100), y(0), strokeColor=INK, strokeWidth=0.9))
    d.add(Line(x(0), y(0), x(0), y(100), strokeColor=INK, strokeWidth=0.9))
    for factor, color, width in ((1, BLUE, 1.8), (26.8 / 34, colors.HexColor("#b0502f"), 1.5)):
        curve = Curve(strokeColor=color, strokeWidth=width, fillColor=None)
        curve.moveTo(x(0), y(0))
        for p in range(1, 101):
            curve.lineTo(x(p), y(saturation(p * factor)))
        d.add(curve)
    label(d, x(22), y(66), "Normal", 8.4, "end", BLUE)
    label(d, x(47), y(56), "Bergeser ke kanan", 8.4, "start", colors.HexColor("#b0502f"))
    label(d, x(50), 6, "PO2 (mmHg)", 8.6)
    label(d, x(0), y(100) + 8, "Saturasi hemoglobin (%)", 8.6, "start")
    return d


# ---------------------------------------------------------------- BAB I
chapter("BAB I Struktur Saluran Napas dan Paru")
P("Sistem pernapasan memindahkan oksigen dari udara ke darah dan mengeluarkan karbon dioksida dari darah ke udara. Tugas itu dibagi antara dua bagian. Zona konduksi, dari hidung sampai bronkiolus terminalis, menghantarkan, menghangatkan, melembapkan, dan menyaring udara. Zona respiratorik, dari bronkiolus respiratorius sampai alveolus, adalah satu-satunya tempat pertukaran gas berlangsung.")
S("1.1 Trakea dan percabangan bronkus")
P("Trakea ditopang cincin tulang rawan berbentuk huruf C yang terbuka ke belakang, sehingga esofagus dapat melebar saat menelan. Setinggi angulus sterni trakea bercabang menjadi dua bronkus utama. Bronkus utama kanan lebih lebar, lebih pendek, dan lebih tegak daripada yang kiri. Karena itu benda asing yang terhirup lebih sering masuk ke paru kanan.")
plate("Gray961.png", 78 * mm, "Gambar 1.1 Laring, trakea, dan bronkus dilihat dari depan (Gray, 1918, pelat 961).")
P("Saluran napas bercabang sekitar 23 kali. Makin ke distal, tulang rawan dan kelenjar menghilang, sedangkan otot polos secara relatif makin menonjol. Bronkiolus tidak memiliki tulang rawan, sehingga kalibernya sangat ditentukan oleh tonus otot polos dan tarikan jaringan elastik di sekitarnya. Dari sini dapat dipahami mengapa asma dan emfisema menyempitkan saluran napas kecil melalui dua jalan yang berbeda.")
S("1.2 Paru dan pleura")
P("Paru kanan memiliki tiga lobus yang dipisahkan fisura oblik dan fisura horizontal, sedangkan paru kiri memiliki dua lobus dan sebuah lekukan untuk jantung. Bronkus, arteri pulmonalis, dan vena pulmonalis masuk serta keluar melalui hilus pada permukaan medial. Pleura viseral melapisi paru dan pleura parietal melapisi dinding dada. Di antara keduanya terdapat rongga pleura yang berisi sedikit cairan dan bertekanan lebih rendah daripada atmosfer, sehingga paru tetap mengembang mengikuti gerak dinding dada.")
plate("Gray972.png", 82 * mm, "Gambar 1.2 Permukaan medial paru kanan dengan hilus, bronkus, dan pembuluh pulmonal (Gray, 1918, pelat 972).")
S("1.3 Alveolus dan sawar darah-udara")
P("Paru orang dewasa memiliki ratusan juta alveolus dengan luas permukaan total sekitar 70 meter persegi. Sel alveolar tipe I yang sangat pipih menutupi sebagian besar permukaan dan menjadi jalur difusi. Sel alveolar tipe II menghasilkan surfaktan serta membelah untuk menggantikan sel tipe I yang rusak. Makrofag alveolar membersihkan partikel dan mikroorganisme. Sawar darah-udara tersusun atas sel tipe I, membran basal yang menyatu, dan endotel kapiler, dengan tebal hanya sekitar setengah mikrometer.")
plate("Gray974.png", 82 * mm, "Gambar 1.3 Sediaan mikroskopik lobulus paru yang memperlihatkan duktus alveolaris dan alveolus (Gray, 1918, pelat 974).")

# ---------------------------------------------------------------- BAB II
chapter("BAB II Fisiologi Pernapasan")
S("2.1 Mekanika ventilasi")
P("Udara mengalir karena perbedaan tekanan. Saat inspirasi, diafragma berkontraksi dan mendatar, muskulus interkostalis eksternus mengangkat iga, volume toraks bertambah, dan tekanan alveolus turun di bawah tekanan atmosfer. Ekspirasi tenang berlangsung pasif karena recoil elastik paru. Komplians menyatakan kemudahan paru untuk mengembang. Surfaktan menurunkan tegangan permukaan alveolus, sehingga komplians meningkat dan alveolus kecil tidak kolaps.")
P("Menurut hukum Laplace, tekanan yang diperlukan untuk menjaga alveolus tetap terbuka sebanding dengan tegangan permukaan dan berbanding terbalik dengan jari-jarinya. Tanpa surfaktan, alveolus kecil akan mengosongkan isinya ke alveolus besar. Inilah yang terjadi pada sindrom gawat napas neonatus akibat paru prematur.")
table("Tabel 2.1 Volume dan kapasitas paru pada laki-laki dewasa rata-rata", [
    ["Volume atau kapasitas", "Arti", "Nilai kira-kira"],
    ["Volume tidal (VT)", "Udara tiap napas biasa", "500 mL"],
    ["Volume cadangan inspirasi (VCI)", "Tambahan maksimal setelah inspirasi biasa", "3000 mL"],
    ["Volume cadangan ekspirasi (VCE)", "Udara yang masih dapat dihembuskan setelah ekspirasi biasa", "1100 mL"],
    ["Volume residu (VR)", "Udara yang tersisa setelah ekspirasi maksimal", "1200 mL"],
    ["Kapasitas residu fungsional (KRF)", "VCE + VR", "2300 mL"],
    ["Kapasitas vital (KV)", "VCI + VT + VCE", "4600 mL"],
    ["Kapasitas paru total (KPT)", "KV + VR", "5800 mL"],
], [58, 72, 30])
P("Volume residu tidak dapat diukur dengan spirometri sederhana karena tidak pernah keluar dari paru. Tidak seluruh udara tidal sampai ke alveolus. Sekitar 150 mL tertinggal di ruang rugi anatomi, sehingga ventilasi alveolar pada frekuensi 12 kali per menit adalah (500 − 150) × 12 = 4200 mL per menit.")
S("2.2 Pertukaran gas dan rasio ventilasi-perfusi")
P("Gas berdifusi menuruni gradien tekanan parsial. Tekanan oksigen alveolus dihitung dengan persamaan gas alveolus:")
F("P<sub>A</sub>O<sub>2</sub> = F<sub>i</sub>O<sub>2</sub> × (P<sub>atm</sub> − P<sub>H2O</sub>) − P<sub>a</sub>CO<sub>2</sub> / R")
P("Di permukaan laut, 0,21 × (760 − 47) − 40 / 0,8 menghasilkan sekitar 100 mmHg. Selisih antara tekanan oksigen alveolus dan arteri disebut gradien A-a. Gradien ini normal pada hipoventilasi murni dan melebar pada gangguan ventilasi-perfusi, pirau, atau gangguan difusi.")
P("Rasio ventilasi terhadap perfusi (V/Q) seluruh paru sekitar 0,8. Pada posisi tegak, apeks paru memiliki rasio yang tinggi dan basal paru memiliki rasio yang rendah. Alveolus yang mendapat darah tanpa udara bekerja sebagai pirau, sedangkan alveolus yang mendapat udara tanpa darah bekerja sebagai ruang rugi. Arteriol paru menyempit bila oksigen alveolus rendah. Vasokonstriksi hipoksik ini mengalihkan darah ke daerah yang berventilasi baik, tetapi bila hipoksia menyeluruh dan menetap, tekanan arteri pulmonalis akan meningkat.")
S("2.3 Transpor oksigen dan karbon dioksida")
P("Hampir seluruh oksigen diangkut terikat pada hemoglobin. Kurva disosiasi berbentuk sigmoid karena pengikatan satu molekul oksigen mempermudah pengikatan berikutnya. Pada bagian kurva yang datar, penurunan PO<sub>2</sub> dari 100 ke 60 mmHg hanya menurunkan saturasi menjadi sekitar 90%. Di bawah 60 mmHg kurva menjadi curam dan saturasi turun cepat. Kenaikan suhu, karbon dioksida, ion hidrogen, dan 2,3-BPG menggeser kurva ke kanan, sehingga oksigen lebih mudah dilepaskan ke jaringan.")
drawing(dissociation(), "Gambar 2.1 Kurva disosiasi oksigen-hemoglobin, normal dan bergeser ke kanan.")
P("Sekitar 70% karbon dioksida diangkut sebagai bikarbonat. Di dalam eritrosit, karbonat anhidrase mempercepat reaksi CO<sub>2</sub> + H<sub>2</sub>O menjadi H<sub>2</sub>CO<sub>3</sub>, yang terurai menjadi H<sup>+</sup> dan HCO<sub>3</sub><sup>−</sup>. Sisanya terikat pada hemoglobin sebagai karbamino atau larut dalam plasma.")
S("2.4 Kendali pernapasan dan keseimbangan asam-basa")
P("Irama napas dibentuk di medula oblongata dan dihaluskan oleh pons. Kemoreseptor sentral peka terhadap ion hidrogen di cairan serebrospinal, yang mencerminkan PCO<sub>2</sub> darah. Kemoreseptor perifer di badan karotis dan badan aorta terangsang kuat bila PO<sub>2</sub> arteri turun di bawah sekitar 60 mmHg.")
table("Tabel 2.2 Nilai rujukan analisis gas darah arteri", [
    ["Parameter", "Rentang normal", "Arti bila berubah"],
    ["pH", "7,35–7,45", "Rendah: asidemia; tinggi: alkalemia"],
    ["PaCO<sub>2</sub>", "35–45 mmHg", "Naik: hipoventilasi; turun: hiperventilasi"],
    ["PaO<sub>2</sub>", "80–100 mmHg", "Turun: hipoksemia"],
    ["HCO<sub>3</sub><sup>−</sup>", "22–26 mEq/L", "Komponen metabolik atau kompensasi ginjal"],
    ["SaO<sub>2</sub>", "95–100%", "Turun mengikuti kurva disosiasi"],
], [36, 44, 80])
P("Gagal napas tipe 1 ditandai PaO<sub>2</sub> kurang dari 60 mmHg dengan PaCO<sub>2</sub> normal atau rendah. Gagal napas tipe 2 ditandai PaCO<sub>2</sub> lebih dari 45 mmHg karena ventilasi alveolar tidak mencukupi. Hipoventilasi menimbulkan asidosis respiratorik, dan ginjal mengompensasinya dalam beberapa hari dengan menahan bikarbonat.")

# ---------------------------------------------------------------- BAB III
chapter("BAB III Patologi Paru")
S("3.1 Pola obstruktif dan restriktif")
P("Penyakit paru difus dibagi menurut gangguan fungsinya. Pada pola obstruktif, udara sulit keluar karena saluran napas menyempit atau kehilangan penyangga elastik. Pada pola restriktif, paru sulit mengembang karena jaringan paru kaku atau dinding dada terbatas geraknya.")
table("Tabel 3.1 Perbandingan pola obstruktif dan restriktif pada spirometri", [
    ["Ciri", "Obstruktif", "Restriktif"],
    ["VEP<sub>1</sub>/KVP", "Menurun", "Normal atau meningkat"],
    ["VEP<sub>1</sub>", "Menurun", "Menurun sebanding dengan KVP"],
    ["Kapasitas paru total", "Normal atau meningkat", "Menurun"],
    ["Mekanisme", "Tahanan aliran meningkat, udara terperangkap", "Komplians atau pengembangan menurun"],
    ["Contoh", "Asma, emfisema, bronkitis kronis, bronkiektasis", "Fibrosis paru, kifoskoliosis, kelemahan otot napas"],
], [38, 61, 61])
S("3.2 Emfisema dan bronkitis kronis")
P("Emfisema adalah pelebaran permanen rongga udara di distal bronkiolus terminalis yang disertai kerusakan dindingnya. Asap rokok menarik neutrofil dan makrofag yang melepaskan elastase, sekaligus menonaktifkan alfa-1-antitripsin. Serat elastik hancur, recoil menurun, dan saluran napas kecil kolaps saat ekspirasi. Emfisema sentriasinar berkaitan dengan merokok dan menonjol di lobus atas, sedangkan emfisema panasinar berkaitan dengan defisiensi alfa-1-antitripsin dan menonjol di lobus bawah.")
P("Bronkitis kronis didefinisikan secara klinis sebagai batuk produktif sedikitnya tiga bulan dalam dua tahun berturut-turut. Secara mikroskopik tampak pembesaran kelenjar submukosa, bertambahnya sel goblet, dan radang dinding bronkus. Indeks Reid, yaitu perbandingan tebal kelenjar terhadap tebal dinding dari epitel sampai tulang rawan, meningkat melebihi 0,4.")
S("3.3 Pneumonia lobaris")
P("Pada pneumonia lobaris, eksudat mengisi alveolus satu lobus secara hampir serentak. Rongga yang semula berisi udara menjadi padat. Pemadatan ini disebut konsolidasi, dan prosesnya melewati empat stadium.")
table("Tabel 3.2 Stadium pneumonia lobaris", [
    ["Stadium", "Gambaran makroskopik", "Gambaran mikroskopik"],
    ["Kongesti", "Paru berat, merah, dan basah", "Kapiler melebar, cairan edema dengan banyak bakteri"],
    ["Hepatisasi merah", "Merah dan padat seperti hati", "Alveolus berisi eritrosit, neutrofil, dan fibrin"],
    ["Hepatisasi kelabu", "Kelabu kecokelatan, tetap padat", "Eritrosit hancur, eksudat fibrinosupuratif menetap"],
    ["Resolusi", "Paru kembali lunak", "Eksudat dicerna enzim dan dibersihkan makrofag"],
], [34, 58, 68])
S("3.4 Tuberkulosis dan granuloma kaseosa")
P("Mycobacterium tuberculosis yang terhirup difagosit makrofag alveolar, tetapi bertahan hidup dengan menghambat penyatuan fagosom dan lisosom. Setelah sekitar tiga minggu, limfosit T helper 1 menghasilkan interferon gama yang mengaktifkan makrofag. Makrofag berubah menjadi sel epiteloid, sebagian menyatu menjadi sel datia Langhans, dan bagian tengah granuloma mengalami nekrosis kaseosa. Lesi primer di parenkim bersama kelenjar getah bening hilus disebut kompleks Ghon.")
drawing(flow(["Basil terhirup sampai ke alveolus", "Difagosit makrofag, tetapi tetap hidup", "Sel T helper 1 melepaskan interferon gama", "Sel epiteloid dan sel datia Langhans membentuk granuloma", "Nekrosis kaseosa di pusat granuloma"]), "Gambar 3.1 Alur pembentukan granuloma pada tuberkulosis.")
S("3.5 Edema paru dan cedera alveolus difus")
P("Edema paru kardiogenik timbul karena tekanan hidrostatik kapiler meningkat, sehingga cairan yang keluar miskin protein. Pada sindrom gawat napas akut (ARDS), sawar alveolus-kapiler rusak akibat peradangan, sehingga cairan kaya protein membanjiri alveolus. Fase eksudatif ditandai membran hialin yang melapisi dinding alveolus. Kerusakan sel tipe II mengurangi surfaktan, alveolus kolaps, dan timbul pirau yang membuat hipoksemia sukar membaik dengan oksigen.")

# ---------------------------------------------------------------- BAB IV
chapter("BAB IV Penyakit Sistem Pernapasan")
S("4.1 Asma")
P("Asma adalah peradangan kronis saluran napas dengan hiperresponsivitas bronkus dan hambatan aliran udara yang bervariasi. Pada asma alergik, pajanan alergen memicu ikatan silang IgE pada sel mast. Histamin dan leukotrien menimbulkan bronkokonstriksi, edema mukosa, dan sekresi mukus dalam hitungan menit. Beberapa jam kemudian eosinofil memperpanjang peradangan. Pasien mengalami mengi, sesak napas, rasa berat di dada, dan batuk yang memburuk pada malam hari.")
P("Diagnosis didukung perbaikan VEP<sub>1</sub> sedikitnya 12% dan 200 mL setelah bronkodilator. Peradangan dikendalikan dengan kortikosteroid inhalasi, sedangkan gejala diredakan dengan bronkodilator kerja cepat.")
S("4.2 Penyakit paru obstruktif kronik (PPOK)")
P("PPOK ditandai gejala pernapasan yang menetap dan hambatan aliran udara yang tidak sepenuhnya reversibel, terutama akibat asap rokok dan polusi udara. Diagnosis ditegakkan bila VEP<sub>1</sub>/KVP setelah bronkodilator kurang dari 0,70. Berhenti merokok memperlambat penurunan fungsi paru. Pada eksaserbasi dengan risiko retensi karbon dioksida, oksigen diberikan terkendali dengan sasaran saturasi 88–92%.")
table("Tabel 4.1 Perbedaan asma dan PPOK", [
    ["Ciri", "Asma", "PPOK"],
    ["Awitan", "Sering sejak kanak-kanak", "Umumnya setelah usia 40 tahun"],
    ["Gejala", "Hilang timbul, memburuk malam hari", "Menetap dan progresif"],
    ["Sel radang utama", "Eosinofil", "Neutrofil dan makrofag"],
    ["Reversibilitas", "Umumnya reversibel", "Tidak sepenuhnya reversibel"],
    ["Kerusakan alveolus", "Tidak ada", "Ada pada emfisema"],
], [42, 59, 59])
S("4.3 Pneumonia")
P("Pneumonia komunitas paling sering disebabkan Streptococcus pneumoniae. Demam, batuk berdahak, nyeri dada pleuritik, dan sesak napas timbul karena alveolus terisi eksudat. Daerah yang padat tetap mendapat darah tetapi tidak mendapat udara, sehingga terjadi pirau dan hipoksemia. Konsolidasi menghantarkan getaran lebih baik daripada udara, dan karena itu fremitus meningkat serta suara napas menjadi bronkial.")
S("4.4 Tuberkulosis paru")
P("Batuk dua minggu atau lebih, batuk darah, demam, keringat malam, dan penurunan berat badan mengarah pada tuberkulosis paru aktif. Reaktivasi khas mengenai apeks paru dan dapat membentuk kavitas. Diagnosis dipastikan dengan tes cepat molekuler atau biakan dahak. Pengobatan tuberkulosis sensitif obat terdiri atas fase intensif dua bulan dengan isoniazid, rifampisin, pirazinamid, dan etambutol, lalu fase lanjutan empat bulan dengan isoniazid dan rifampisin.")
S("4.5 Efusi pleura dan pneumotoraks")
P("Efusi pleura adalah penumpukan cairan di rongga pleura. Transudat timbul karena perubahan tekanan hidrostatik atau onkotik, sedangkan eksudat timbul karena radang atau keganasan. Menurut kriteria Light, cairan tergolong eksudat bila rasio protein cairan terhadap serum lebih dari 0,5, rasio LDH lebih dari 0,6, atau LDH cairan lebih dari dua pertiga batas atas normal serum.")
P("Pneumotoraks adalah masuknya udara ke rongga pleura sehingga paru kolaps. Pada pneumotoraks ventil, udara masuk tetapi tidak dapat keluar. Tekanan yang terus naik mendorong mediastinum dan menghambat aliran balik vena, sehingga dekompresi harus dilakukan segera tanpa menunggu foto toraks.")
table("Tabel 4.2 Temuan pemeriksaan fisik toraks", [
    ["Keadaan", "Fremitus", "Perkusi", "Suara napas", "Trakea"],
    ["Konsolidasi", "Meningkat", "Redup", "Bronkial, ronki", "Di tengah"],
    ["Efusi pleura", "Menurun", "Pekak", "Menurun", "Menjauhi sisi sakit bila masif"],
    ["Pneumotoraks", "Menurun", "Hipersonor", "Menghilang", "Menjauhi sisi sakit pada tipe ventil"],
    ["Atelektasis obstruktif", "Menurun", "Redup", "Menurun", "Mendekati sisi sakit"],
    ["Emfisema", "Menurun", "Hipersonor", "Menurun", "Di tengah"],
], [36, 25, 25, 32, 42])
S("4.6 Emboli paru dan ARDS")
P("Emboli paru umumnya berasal dari trombus vena dalam tungkai. Daerah di belakang sumbatan mendapat udara tanpa darah, sehingga ruang rugi bertambah. Pasien mendadak sesak, takikardia, dan nyeri dada pleuritik, sering kali dengan foto toraks yang tampak hampir normal. Diagnosis dipastikan dengan CT angiografi pulmonal dan terapi utamanya antikoagulan. Menurut definisi Berlin, ARDS timbul dalam satu minggu setelah pencetus, dengan kekeruhan bilateral dan rasio PaO<sub>2</sub>/FiO<sub>2</sub> tidak lebih dari 300 mmHg.")
S("4.7 Kanker paru")
P("Adenokarsinoma adalah jenis tersering dan cenderung tumbuh di perifer. Karsinoma sel skuamosa cenderung sentral, dapat membentuk kavitas, dan dapat menyebabkan hiperkalsemia melalui PTHrP. Karsinoma sel kecil berasal dari sel neuroendokrin, sangat berkaitan dengan merokok, cepat menyebar, dan dapat menghasilkan ADH atau ACTH. Batuk yang berubah, batuk darah, suara serak, dan penurunan berat badan pada perokok perlu segera diselidiki.")
S("Tentang dokumen ini")
P("Dokumen contoh ini disusun untuk JARVIS agar pembacaan, rangkuman, dan pencarian dapat dicoba tanpa mengunggah berkas sendiri. Pelat anatomi berasal dari Gray’s Anatomy edisi 1918 (domain publik). Gunakan buku ajar dan pedoman klinis terbaru sebagai rujukan utama.")

out = root / "assets/samples/sistem-pernapasan.pdf"
doc = Doc(str(out), pagesize=A4, title=TITLE, author="Dokumen contoh JARVIS", subject="Sistem pernapasan", invariant=1)
doc.marks = 0
doc.addPageTemplates(PageTemplate(id="p", frames=[Frame(25 * mm, 18 * mm, W - 50 * mm, H - 38 * mm, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)], onPage=furniture))
doc.build(story)
print(out, out.stat().st_size)
