import { Activity, AudioLines, Bone, BookOpen, ChartNoAxesColumn, Droplets, Gauge, LayoutDashboard, Microscope, Pill, ScanLine, Settings2, type LucideIcon } from "lucide-react";

export interface NavItem { id: string; href: string; title: string; short: string; en: string; desc: string; icon: LucideIcon; group: "utama" | "lab" | "belajar" }

export const NAV: NavItem[] = [
  { id: "dashboard", href: "/", title: "Dasbor", short: "Dasbor", en: "Dashboard", desc: "Ringkasan kegiatan belajar", icon: LayoutDashboard, group: "utama" },
  { id: "anatomi", href: "/anatomi", title: "Anatomi 3D", short: "Anatomi", en: "3D Anatomy", desc: "Bedah digital sistem respirasi, dari hidung sampai membran alveolus-kapiler", icon: Bone, group: "lab" },
  { id: "fisiologi", href: "/fisiologi", title: "Simulator Fisiologi", short: "Fisiologi", en: "Physiology Simulator", desc: "Ubah volume, compliance, dan resistensi, lalu amati mekanika paru berubah", icon: Activity, group: "lab" },
  { id: "suara-paru", href: "/suara-paru", title: "Laboratorium Suara Paru", short: "Suara paru", en: "Lung Sound Laboratory", desc: "Auskultasi dengan rekaman klinis asli dan spektrogram", icon: AudioLines, group: "lab" },
  { id: "radiologi", href: "/radiologi", title: "Laboratorium Radiologi", short: "Radiologi", en: "Radiology Laboratory", desc: "Foto toraks dan CT asli dengan interpretasi ABCDE", icon: ScanLine, group: "lab" },
  { id: "pertukaran-gas", href: "/pertukaran-gas", title: "Laboratorium Pertukaran Gas", short: "Pertukaran gas", en: "Gas Exchange Laboratory", desc: "Difusi O₂ dan CO₂ di alveolus 3D serta rasio ventilasi-perfusi", icon: Droplets, group: "lab" },
  { id: "ventilator", href: "/ventilator", title: "Simulator Ventilator", short: "Ventilator", en: "Ventilator Simulator", desc: "Mode, gelombang, dan interaksi ventilator dengan mekanika paru", icon: Gauge, group: "lab" },
  { id: "histopatologi", href: "/histopatologi", title: "Atlas Histopatologi", short: "Histopatologi", en: "Histopathology Atlas", desc: "Preparat digital asli: jaringan normal dan patologis", icon: Microscope, group: "lab" },
  { id: "farmakologi", href: "/farmakologi", title: "Laboratorium Farmakologi", short: "Farmakologi", en: "Pharmacology Laboratory", desc: "Mekanisme obat respirasi dari reseptor sampai bronkus", icon: Pill, group: "lab" },
  { id: "pustaka", href: "/pustaka", title: "Pustaka Belajar", short: "Pustaka", en: "Learning Library", desc: "Penyakit dan konsep yang menghubungkan semua laboratorium", icon: BookOpen, group: "belajar" },
  { id: "progres", href: "/progres", title: "Progres Saya", short: "Progres", en: "My Progress", desc: "Aktivitas yang benar-benar sudah diselesaikan", icon: ChartNoAxesColumn, group: "belajar" },
  { id: "pengaturan", href: "/pengaturan", title: "Pengaturan", short: "Pengaturan", en: "Settings", desc: "Tema, kualitas grafis, dan data belajar", icon: Settings2, group: "belajar" },
];
export const LABS = NAV.filter((n) => n.group === "lab");
export const navOf = (id: string) => NAV.find((n) => n.id === id)!;
