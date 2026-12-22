import { HIDE_NC } from "@/lib/utils";
/** Daftar ringan semua kegiatan yang dihitung sebagai progres. Kecocokannya dengan data asli dijaga tests/content.test.ts. */
export interface Activity { id: string; module: string; label: string; verb: string; href: string }
type Pair = [string, string];
const T: Record<string, Pair[]> = {
  materi: [["anatomi-respirasi", "Anatomi sistem respirasi"], ["mekanika-napas", "Mekanika dan ventilasi paru"], ["auskultasi-paru", "Auskultasi dan suara paru"], ["foto-toraks", "Membaca foto toraks"], ["pertukaran-gas", "Difusi, transpor gas, dan V/Q"], ["ventilasi-mekanik", "Dasar ventilasi mekanik"], ["jaringan-paru", "Histologi dan patologi jaringan paru"], ["obat-respirasi", "Farmakologi sistem respirasi"]],
  diseksi: [["paru-kanan", "Paru kanan"], ["paru-kiri", "Paru kiri"], ["saluran-atas", "Saluran napas atas"], ["pohon-bronkial", "Pohon trakeobronkial"], ["dinding-dada", "Dinding dada dan diafragma"]],
  fisio: [["normal", "Paru normal"], ["obstruktif", "Obstruktif (umum)"], ["restriktif", "Restriktif (umum)"], ["asma", "Asma (serangan)"], ["ppok", "PPOK"], ["fibrosis", "Fibrosis paru"], ["emfisema", "Emfisema"]],
  suara: [["vesikular", "Vesikular"], ["trakeal", "Trakeal"], ["bronkial", "Bronkial"], ["bronkovesikular", "Bronkovesikular"], ["wheeze", "Mengi (wheezing)"], ["ronki", "Ronki"], ["krepitasi-halus", "Ronki basah halus"], ["krepitasi-kasar", "Ronki basah kasar"], ["stridor", "Stridor"], ["gesekan-pleura", "Gesekan pleura"]],
  radiologi: [["normal", "Toraks normal"], ["pneumonia", "Pneumonia lobus superior kanan"], ["tb", "Tuberkulosis paru"], ["efusi", "Efusi pleura"], ["pneumotoraks", "Pneumotoraks"], ["hidropneumotoraks", "Hidropneumotoraks"], ["atelektasis", "Atelektasis lobus inferior kiri"], ["edema", "Edema paru"], ["ppok", "PPOK"], ["emfisema", "Emfisema"], ["ild", "Penyakit paru interstisial"], ["massa", "Massa paru"], ["kardiomegali", "Kardiomegali"], ["ards", "ARDS"]],
  vent: [["normal", "Paru normal"], ["obstruktif", "Obstruksi berat (asma)"], ["restriktif", "Restriktif (fibrosis)"], ["ards", "ARDS"], ["ppok", "PPOK dengan usaha napas"], ["resistensi", "Resistensi naik mendadak"], ["compliance", "Compliance turun mendadak"]],
  histo: [["trakea", "Trakea"], ["trakea-dinding", "Lapisan dinding trakea"], ["bronkus-normal", "Bronkus"], ["bronkiolus-normal", "Bronkiolus"], ["alveolus-normal", "Alveolus"], ["pleura-normal", "Pleura viseral"], ["arteri-pulmonalis", "Pembuluh pulmonal"], ["asma", "Asma"], ["bronkitis-kronik", "Bronkitis kronik"], ["emfisema", "Emfisema"], ["pneumonia", "Pneumonia akut"], ["bronkopneumonia", "Bronkopneumonia"], ["tb", "Tuberkulosis paru"], ["tb-sel", "Sel pada granuloma TB"], ["ild", "Penyakit paru interstisial"], ["fibrosis", "Fibrosis paru"], ["ards", "ARDS (kerusakan alveolar difus)"], ["adenokarsinoma", "Adenokarsinoma paru"], ["karsinoma-skuamosa", "Karsinoma sel skuamosa"]],
  farmasi: [["salbutamol", "Salbutamol"], ["formoterol", "Formoterol"], ["salmeterol", "Salmeterol"], ["ipratropium", "Ipratropium"], ["tiotropium", "Tiotropium"], ["budesonide", "Budesonid"], ["beclometasone", "Beklometason"], ["fluticasone", "Flutikason"], ["montelukast", "Montelukast"], ["teofilin", "Teofilin"], ["asetilsistein", "Asetilsistein"], ["betalaktam", "Amoksisilin dan β-laktam"], ["makrolid", "Azitromisin dan makrolid"], ["doksisiklin", "Doksisiklin"], ["kuinolon", "Levofloksasin"], ["isoniazid", "Isoniazid (H)"], ["rifampisin", "Rifampisin (R)"], ["pirazinamid", "Pirazinamid (Z)"], ["etambutol", "Etambutol (E)"], ["oseltamivir", "Oseltamivir"]],
  pustaka: [["asma", "Asma"], ["ppok", "PPOK"], ["pneumonia", "Pneumonia"], ["tuberkulosis", "Tuberkulosis paru"], ["efusi-pleura", "Efusi pleura"], ["pneumotoraks", "Pneumotoraks"], ["atelektasis", "Atelektasis"], ["edema-paru", "Edema paru"], ["ards", "ARDS"], ["fibrosis-paru", "Fibrosis paru dan ILD"], ["kanker-paru", "Kanker paru"], ["emboli-paru", "Emboli paru"]],
};
const LESSON_MODULE: Record<string, string> = {"anatomi-respirasi": "anatomi", "mekanika-napas": "fisiologi", "auskultasi-paru": "suara-paru", "foto-toraks": "radiologi", "pertukaran-gas": "pertukaran-gas", "ventilasi-mekanik": "ventilator", "jaringan-paru": "histopatologi", "obat-respirasi": "farmakologi"};
/** Hanya memakai media nonkomersial, jadi disembunyikan bersama medianya. */
const NC: Record<string, string[]> = { suara: ["trakeal"], radiologi: ["pneumonia", "tb", "pneumotoraks", "hidropneumotoraks", "atelektasis", "edema", "kardiomegali"] };
const mk = (kind: string, module: string, verb: string, href: (id: string) => string): Activity[] => T[kind].filter(([id]) => !(HIDE_NC && NC[kind]?.includes(id))).map(([id, label]) => ({ id: `${kind}:${id}`, module, label, verb, href: href(id) }));
export const ACTIVITIES: Activity[] = [
  ...T.materi.map(([id, label]) => ({ id: `materi:${id}`, module: LESSON_MODULE[id], label, verb: "Membaca materi", href: `/${LESSON_MODULE[id]}?tab=materi&m=${id}` })),
  ...mk("diseksi", "anatomi", "Menuntaskan diseksi", (i) => `/anatomi?mode=diseksi&d=${i}`),
  ...mk("fisio", "fisiologi", "Menjalankan simulasi", (i) => `/fisiologi?p=${i}`),
  ...mk("suara", "suara-paru", "Mendengarkan", (i) => `/suara-paru?i=${i}`),
  ...mk("radiologi", "radiologi", "Membaca kasus", (i) => `/radiologi?k=${i}`),
  { id: "gas:langkah", module: "pertukaran-gas", label: "Lima langkah pertukaran gas", verb: "Mengikuti", href: "/pertukaran-gas" },
  { id: "gas:vq", module: "pertukaran-gas", label: "Lima kondisi V/Q", verb: "Membandingkan", href: "/pertukaran-gas?k=vq" },
  { id: "gas:kurva", module: "pertukaran-gas", label: "Kurva pertukaran gas", verb: "Menjelajahi", href: "/pertukaran-gas" },
  ...mk("vent", "ventilator", "Mencapai target", (i) => `/ventilator?k=${i}`),
  ...mk("histo", "histopatologi", "Mengenali jaringan", (i) => `/histopatologi?i=${i}`),
  ...mk("farmasi", "farmakologi", "Mempelajari mekanisme", (i) => `/farmakologi?o=${i}`),
  ...mk("pustaka", "pustaka", "Membaca penyakit", (i) => `/pustaka/${i}`),
];
export const MODULES = ["anatomi", "fisiologi", "suara-paru", "radiologi", "pertukaran-gas", "ventilator", "histopatologi", "farmakologi", "pustaka"];
export const countOf = (done: Record<string, number>, m?: string) => { const l = m ? ACTIVITIES.filter((a) => a.module === m) : ACTIVITIES; return { n: l.filter((a) => done[a.id]).length, of: l.length }; };

/** Topik lanjutan yang berkaitan dengan kegiatan terakhir. */
const RELATED: Record<string, string[]> = {
  "materi:anatomi-respirasi": ["diseksi:pohon-bronkial", "histo:bronkus-normal"], "materi:mekanika-napas": ["fisio:normal", "fisio:ppok"], "materi:auskultasi-paru": ["suara:vesikular", "suara:wheeze"], "materi:foto-toraks": ["radiologi:normal", "radiologi:efusi"],
  "materi:pertukaran-gas": ["gas:langkah", "gas:vq"], "materi:ventilasi-mekanik": ["vent:normal", "vent:ards"], "materi:jaringan-paru": ["histo:alveolus-normal", "histo:emfisema"], "materi:obat-respirasi": ["farmasi:salbutamol", "farmasi:budesonide"],
  "fisio:asma": ["farmasi:salbutamol", "pustaka:asma"], "fisio:ppok": ["pustaka:ppok", "vent:ppok"], "fisio:fibrosis": ["histo:fibrosis", "pustaka:fibrosis-paru"], "fisio:emfisema": ["histo:emfisema", "radiologi:emfisema"],
  "suara:wheeze": ["histo:asma", "pustaka:asma"], "suara:krepitasi-halus": ["radiologi:ild", "pustaka:fibrosis-paru"], "suara:krepitasi-kasar": ["radiologi:pneumonia", "pustaka:pneumonia"], "suara:gesekan-pleura": ["radiologi:efusi", "pustaka:efusi-pleura"],
  "radiologi:pneumonia": ["histo:pneumonia", "pustaka:pneumonia"], "radiologi:tb": ["histo:tb", "farmasi:rifampisin"], "radiologi:efusi": ["pustaka:efusi-pleura"], "radiologi:pneumotoraks": ["pustaka:pneumotoraks"], "radiologi:ards": ["vent:ards", "histo:ards"], "radiologi:massa": ["histo:adenokarsinoma", "pustaka:kanker-paru"], "radiologi:edema": ["pustaka:edema-paru"], "radiologi:atelektasis": ["pustaka:atelektasis"],
  "gas:langkah": ["gas:vq"], "gas:vq": ["pustaka:emboli-paru", "pustaka:ards"], "vent:ards": ["pustaka:ards", "histo:ards"], "vent:ppok": ["pustaka:ppok"], "vent:obstruktif": ["pustaka:asma"],
  "histo:asma": ["farmasi:budesonide", "pustaka:asma"], "histo:emfisema": ["pustaka:ppok"], "histo:tb": ["farmasi:isoniazid", "pustaka:tuberkulosis"], "histo:pneumonia": ["farmasi:betalaktam"],
  "farmasi:salbutamol": ["farmasi:budesonide", "farmasi:ipratropium"], "farmasi:isoniazid": ["farmasi:rifampisin"], "farmasi:rifampisin": ["farmasi:pirazinamid", "pustaka:tuberkulosis"], "farmasi:tiotropium": ["pustaka:ppok"],
  "pustaka:asma": ["suara:wheeze", "farmasi:formoterol"], "pustaka:ppok": ["radiologi:ppok", "farmasi:tiotropium"], "pustaka:ards": ["vent:ards"], "pustaka:tuberkulosis": ["radiologi:tb", "farmasi:rifampisin"], "pustaka:pneumonia": ["suara:krepitasi-kasar", "farmasi:betalaktam"],
};
export function suggest(done: Record<string, number>, max = 3): { a: Activity; why: string }[] {
  const by = new Map(ACTIVITIES.map((a) => [a.id, a])), out: { a: Activity; why: string }[] = [], add = (id: string, why: string) => { const a = by.get(id); if (a && !done[id] && !out.some((o) => o.a.id === id) && out.length < max) out.push({ a, why }); };
  const last = Object.entries(done).sort((x, y) => y[1] - x[1]).map((x) => x[0]).filter((id) => by.has(id));
  for (const id of last.slice(0, 4)) for (const r of RELATED[id] ?? []) add(r, `Berkaitan dengan ${by.get(id)!.label}`);
  const order = MODULES.map((m) => ({ m, ...countOf(done, m) })).sort((x, y) => x.n / x.of - y.n / y.of);
  for (const o of order) { const a = ACTIVITIES.find((x) => x.module === o.m && !done[x.id]); if (a) add(a.id, o.n ? "Melanjutkan modul yang belum selesai" : "Modul ini belum dimulai"); }
  return out;
}
