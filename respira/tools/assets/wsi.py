"""Pembaca slide DICOM WSI dari bucket publik NCI Imaging Data Commons lewat HTTP range (tanpa unduh penuh)."""
import io, re, struct, urllib.request, concurrent.futures as cf
import numpy as np, pydicom
from PIL import Image

BUCKET = "https://idc-open-data.s3.amazonaws.com/"


def get(url, a=None, b=None):
    h = {} if a is None else {"Range": f"bytes={a}-{b}"}
    for t in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=60).read()
        except Exception as e:
            err = e
    raise err


def list_series(uuid):
    x = get(f"{BUCKET}?list-type=2&prefix={uuid}/").decode()
    return [(k, int(s)) for k, s in re.findall(r"<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>", x, re.S)]


class Level:
    def __init__(self, key, size):
        self.url, self.size = BUCKET + key, size
        n = 1 << 20
        while True:
            head = get(self.url, 0, min(n, size) - 1)
            i = head.find(b"\xe0\x7f\x10\x00")
            if i > 0 or n >= size:
                break
            n *= 4
        ds = pydicom.dcmread(io.BytesIO(head[:i] if i > 0 else head), force=True, stop_before_pixels=True)
        self.ds, self.pix = ds, i
        self.type = "/".join(ds.get("ImageType", []))
        self.W, self.H = int(ds.TotalPixelMatrixColumns), int(ds.TotalPixelMatrixRows)
        self.tw, self.th = int(ds.Columns), int(ds.Rows)
        self.nx = -(-self.W // self.tw)
        self.n = int(ds.get("NumberOfFrames", 1))
        self.sparse = ds.get("DimensionOrganizationType", "") != "TILED_FULL"
        try:
            self.mpp = float(ds.SharedFunctionalGroupsSequence[0].PixelMeasuresSequence[0].PixelSpacing[0]) * 1000
        except Exception:
            self.mpp = None
        self.encaps = ds.file_meta.TransferSyntaxUID.is_encapsulated if hasattr(ds, "file_meta") else True
        self.off = None

    def _offsets(self):
        if self.off is not None:
            return
        ds, p = self.ds, self.pix
        d = get(self.url, p, p + 20 + 4 * self.n + 64)
        body = 12  # tag+VR+reserved+len (OB, panjang tak terdefinisi)
        blen = struct.unpack("<I", d[body + 4:body + 8])[0]
        base = p + body + 8 + blen
        if "ExtendedOffsetTable" in ds:
            o = np.frombuffer(ds.ExtendedOffsetTable, "<u8"); l = np.frombuffer(ds.ExtendedOffsetTableLengths, "<u8")
            self.off = [(int(base + a + 8), int(n)) for a, n in zip(o, l)]
        elif blen:
            o = list(struct.unpack(f"<{blen // 4}I", d[body + 8:body + 8 + blen])) + [None]
            self.off = [(base + a + 8, (b - a - 8) if b is not None else self.size - base - a - 8) for a, b in zip(o, o[1:])]
        else:  # telusuri item satu per satu dari berkas penuh
            raw = get(self.url); q = base; self.off = []
            while raw[q:q + 4] == b"\xfe\xff\x00\xe0":
                n = struct.unpack("<I", raw[q + 4:q + 8])[0]; self.off.append((q + 8, n)); q += 8 + n

    def region(self, x, y, w, h):
        self._offsets()
        x, y = max(0, int(x)), max(0, int(y)); w, h = min(int(w), self.W - x), min(int(h), self.H - y)
        out = Image.new("RGB", (w, h), "white"); jobs = []
        for ty in range(y // self.th, (y + h - 1) // self.th + 1):
            for tx in range(x // self.tw, (x + w - 1) // self.tw + 1):
                k = ty * self.nx + tx
                if k < len(self.off):
                    jobs.append((tx, ty, *self.off[k]))
        jt = self.ds.get("PhotometricInterpretation", "")
        tables = b""
        def one(j):
            tx, ty, o, n = j
            b = get(self.url, o, o + n - 1)
            im = Image.open(io.BytesIO(b))
            if im.mode == "RGB" and jt == "RGB" and b.find(b"Adobe") < 0:
                im.draft(None, None) if False else None
            return tx, ty, im.convert("RGB")
        with cf.ThreadPoolExecutor(24) as ex:
            for tx, ty, im in ex.map(one, jobs):
                out.paste(im, (tx * self.tw - x, ty * self.th - y))
        return out


class Slide:
    def __init__(self, uuid):
        with cf.ThreadPoolExecutor(8) as ex:
            L = list(ex.map(lambda a: Level(*a), list_series(uuid)))
        self.levels = sorted([l for l in L if "VOLUME" in l.type], key=lambda l: -l.W)
        self.other = [l for l in L if l not in self.levels]

    def overview(self, maxw=1600):
        l = min([l for l in self.levels if l.W >= 500] or self.levels, key=lambda l: abs(l.W - maxw))
        im = l.region(0, 0, l.W, l.H)
        im.thumbnail((maxw, maxw))
        return im
