import { FolderKanban, GraduationCap, LibraryBig, MessagesSquare, Orbit, ScanText, SlidersHorizontal, Waypoints, type LucideIcon } from "lucide-react";
import type { Destination } from "@/lib/types";

export interface Place {
  to: Destination;
  href: string;
  icon: LucideIcon;
  short: [string, string];
  name: [string, string];
}

export const PLACES: Place[] = [
  { to: "command-center", href: "/", icon: Orbit, short: ["Pusat", "Center"], name: ["Pusat Kendali", "Command Center"] },
  { to: "assistant", href: "/assistant", icon: MessagesSquare, short: ["Asisten", "Assistant"], name: ["Asisten", "Assistant"] },
  { to: "intelligence", href: "/intelligence", icon: ScanText, short: ["PDF", "PDF"], name: ["Kecerdasan PDF", "PDF Intelligence"] },
  { to: "library", href: "/library", icon: LibraryBig, short: ["Pustaka", "Library"], name: ["Pustaka Pengetahuan", "Knowledge Library"] },
  { to: "studio", href: "/studio", icon: GraduationCap, short: ["Studio", "Studio"], name: ["Studio Belajar", "Learning Studio"] },
  { to: "graph", href: "/graph", icon: Waypoints, short: ["Peta", "Graph"], name: ["Peta Pengetahuan", "Knowledge Graph"] },
  { to: "projects", href: "/projects", icon: FolderKanban, short: ["Proyek", "Projects"], name: ["Proyek", "Projects"] },
  { to: "settings", href: "/settings", icon: SlidersHorizontal, short: ["Setelan", "Settings"], name: ["Pengaturan", "Settings"] },
];

export const isCurrent = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`) || (href === "/library" && path.startsWith("/documents")));
