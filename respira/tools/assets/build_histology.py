"""Potong area minat dari whole-slide image asli (GTEx, TCGA) di NCI Imaging Data Commons -> WebP.

Pakai: python build_histology.py <idc_index.parquet> <sm_index.parquet> <folder keluaran> [id,...]
"""
import sys, os, json
import duckdb
from wsi import *

IDX, SM, OUT = sys.argv[1:4]
ONLY = set(sys.argv[4].split(",")) if len(sys.argv) > 4 else None
os.makedirs(OUT, exist_ok=True)
# id: (slide, fx, fy, lebar bidang µm, geser dx µm, dy µm)
ROI = {
    "bronkus-normal": ("GTEX-1B933-0925", .16, .40, 1950, 500, 280),
    "bronkiolus-normal": ("GTEX-13O21-3025", .335, .51, 1500, -120, 0),
    "alveolus-normal": ("GTEX-P4PQ-0525", .78, .60, 1200, 60, 60),
    "pleura-normal": ("GTEX-12WSN-0625", .30, .455, 900, 0, 0),
    "arteri-pulmonalis": ("GTEX-P4PQ-0525", .78, .60, 900, -380, -170),
    "asma": ("GTEX-ZZPU-0525", .73, .33, 1200, 100, 0),
    "bronkitis-kronik": ("GTEX-16NGA-0225", .78, .30, 3000, 0, 0),
    "emfisema": ("GTEX-XGQ4-0825", .17, .21, 4000, 0, 0),
    "pneumonia": ("GTEX-144GM-0125", .33, .50, 600, 0, 0),
    "bronkopneumonia": ("GTEX-1AX8Y-0525", .31, .51, 1600, 0, 0),
    "ild": ("GTEX-13113-0425", .22, .69, 1100, 0, 0),
    "fibrosis": ("GTEX-WOFL-1125", .75, .63, 1400, 0, 0),
    "ards": ("GTEX-183FY-0725", .75, .60, 800, 100, -120),
    "adenokarsinoma": ("TCGA-05-4249-01Z-00-DX1", .46, .44, 1000, 0, 0),
    "karsinoma-skuamosa": ("TCGA-21-1071-01Z-00-DX1", .73, .42, 1000, 100, 60),
}
OW, OH = 2200, 1540


def run(kv):
    k, (sid, fx, fy, um, dx, dy) = kv
    u = duckdb.connect().sql(
        f"select i.crdc_series_uuid from '{IDX}' i join '{SM}' s using(SeriesInstanceUID) where s.ContainerIdentifier='{sid}'").fetchall()[0][0]
    s = Slide(u)
    L = max([l for l in s.levels if l.mpp <= um / OW * 1.05] or [s.levels[0]], key=lambda l: l.mpp)
    w = um / L.mpp; h = w * OH / OW
    im = L.region(fx * L.W + dx / L.mpp - w / 2, fy * L.H + dy / L.mpp - h / 2, w, h).resize((OW, OH), Image.LANCZOS)
    im.save(f"{OUT}/{k}.webp", quality=80, method=6)
    ov = s.overview(900); ov.save(f"{OUT}/{k}-ov.webp", quality=74)
    fw, fh = um / (s.levels[0].W * s.levels[0].mpp), um * OH / OW / (s.levels[0].H * s.levels[0].mpp)
    cx, cy = fx + dx / (s.levels[0].W * s.levels[0].mpp), fy + dy / (s.levels[0].H * s.levels[0].mpp)
    return k, dict(slide=sid, uuid=u, um=um, umPerPx=round(um / OW, 4), roi=[round(cx - fw / 2, 4), round(cy - fh / 2, 4), round(fw, 4), round(fh, 4)],
                   ov=[ov.width, ov.height], kb=os.path.getsize(f"{OUT}/{k}.webp") // 1024)


jobs = [kv for kv in ROI.items() if not ONLY or kv[0] in ONLY]
with cf.ThreadPoolExecutor(5) as ex:
    meta = dict(ex.map(run, jobs))
f = f"{OUT}/meta.json"
old = json.load(open(f)) if os.path.exists(f) else {}
old.update(meta)
json.dump(old, open(f, "w"), indent=1)
print({k: v["kb"] for k, v in meta.items()})
