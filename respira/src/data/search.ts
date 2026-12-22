import { STRUCTURES } from "./anatomy";
import { CASES_R, isNC } from "./cases";
import { DISEASES } from "./diseases";
import { DISSECTIONS } from "./dissection";
import { DRUGS } from "./drugs";
import { SLIDES } from "./histo";
import { LESSONS } from "./lessons";
import { MICRO } from "./micro";
import { NAV } from "./nav";
import { SOUNDS } from "./sounds";
import { PRESETS } from "@/lib/engine/respiratory";
import { CASES } from "@/lib/engine/ventilator";
import { HIDE_NC } from "@/lib/utils";
export interface SearchItem { title: string; sub: string; href: string; kind: string; keys: string }
const cut = (s: string, n = 90) => { const t = s.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, "$1").replace(/\*/g, ""); return t.length > n ? t.slice(0, n).replace(/\s\S*$/, "") + "…" : t; };
const TOPICS: [string, string, string, string][] = [
  ["Kurva disosiasi oksihemoglobin", "Pergeseran kurva dan efek Bohr", "/pertukaran-gas", "p50 saturasi bohr oxygen dissociation curve hemoglobin"], ["Efek Haldane", "Transpor CO₂ dalam darah", "/pertukaran-gas", "karbon dioksida bikarbonat haldane"], ["Hukum Fick", "Faktor yang menentukan difusi", "/pertukaran-gas", "difusi membran fick law"],
  ["Pintas (shunt)", "Darah melewati alveolus tanpa udara", "/pertukaran-gas?k=vq&v=pintas", "shunt vq hipoksemia"], ["Ruang rugi", "Ventilasi tanpa perfusi", "/pertukaran-gas?k=vq&v=rugi", "dead space vq emboli"], ["Rasio ventilasi-perfusi", "V/Q rendah, normal, dan tinggi", "/pertukaran-gas?k=vq", "vq ratio ventilation perfusion"],
  ["Spirometri", "Volume paru, FEV₁, dan FVC", "/fisiologi", "spirometry fev1 fvc kapasitas vital volume tidal residu"], ["Compliance paru", "Kurva tekanan-volume", "/fisiologi", "pressure volume loop elastisitas surfaktan"], ["Kurva flow-volume", "Pola obstruktif dan restriktif", "/fisiologi", "flow volume loop"], ["Pembacaan ABCDE", "Urutan membaca foto toraks", "/radiologi?tab=materi&m=foto-toraks", "airway breathing circulation diaphragm interpretasi"],
  ["Auto-PEEP", "Udara terperangkap pada ventilator", "/ventilator?k=obstruktif", "peep intrinsik air trapping"], ["PEEP", "Tekanan positif akhir ekspirasi", "/ventilator?k=ards", "positive end expiratory pressure oksigenasi"], ["Sumber dan lisensi", "Rujukan dan atribusi aset", "/sumber", "referensi atribusi lisensi buku pedoman"],
];
export function buildSearch(): SearchItem[] {
  return [
    ...NAV.map((n) => ({ title: n.title, sub: n.desc, href: n.href, kind: n.group === "lab" ? "Laboratorium" : "Halaman", keys: n.en })),
    ...DISEASES.map((d) => ({ title: d.name, sub: d.sum, href: `/pustaka/${d.id}`, kind: "Penyakit", keys: `${d.en} ${d.group}` })),
    ...STRUCTURES.map((s) => ({ title: s.name, sub: cut(s.desc), href: `/anatomi?s=${s.id}`, kind: "Anatomi", keys: s.latin })),
    ...DRUGS.map((d) => ({ title: d.name, sub: d.cls, href: `/farmakologi?o=${d.id}`, kind: "Obat", keys: `${d.en ?? ""} ${d.group} ${cut(d.moa, 200)}` })),
    ...CASES_R.filter((c) => !HIDE_NC || c.imgs.some((i) => i.ct || !isNC(i.id))).map((c) => ({ title: c.title, sub: `Kasus radiologi, ${c.group.toLowerCase()}`, href: `/radiologi?k=${c.id}`, kind: "Radiologi", keys: "rontgen xray foto toraks ct" })),
    ...SOUNDS.filter((s) => !(HIDE_NC && s.nc)).map((s) => ({ title: s.name, sub: cut(s.short), href: `/suara-paru?i=${s.id}`, kind: "Suara", keys: `${s.en} auskultasi krepitasi` })),
    ...SLIDES.map((s) => ({ title: s.title, sub: cut(s.dx), href: `/histopatologi?i=${s.id}`, kind: s.art ? "Ilustrasi" : "Histologi", keys: `${s.group} mikroskop jaringan preparat` })),
    ...LESSONS.map((l) => ({ title: l.title, sub: `Materi, sekitar ${l.minutes} menit`, href: `/${l.module}?tab=materi&m=${l.id}`, kind: "Materi", keys: l.objectives.join(" ") })),
    ...DISSECTIONS.map((d) => ({ title: `Diseksi ${d.title.toLowerCase()}`, sub: d.sub, href: `/anatomi?mode=diseksi&d=${d.id}`, kind: "Diseksi", keys: "dissection bedah" })),
    ...MICRO.map((m) => ({ title: `${m.title} 3D`, sub: `Tampilan mikroskopis, ${m.scale}`, href: `/anatomi?mode=mikro&z=${m.id}`, kind: "Mikro", keys: "microscopic zoom" })),
    ...PRESETS.map((p) => ({ title: `Simulasi ${p.name}`, sub: "Simulator fisiologi", href: `/fisiologi?p=${p.id}`, kind: "Simulasi", keys: "physiology" })),
    ...CASES.map((c) => ({ title: `Ventilator: ${c.name}`, sub: "Kasus simulator ventilator", href: `/ventilator?k=${c.id}`, kind: "Simulasi", keys: "mechanical ventilation" })),
    ...TOPICS.map(([title, sub, href, keys]) => ({ title, sub, href, kind: "Topik", keys })),
  ];
}
