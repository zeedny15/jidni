export type Block =
  | { p: string }
  | { h: string }
  | { ul: string[] }
  | { ol: string[] }
  | { table: { head: string[]; rows: string[][]; cap?: string } }
  | { flow: string[]; cap?: string }
  | { formula: { name: string; eq: string; where: string[]; note?: string } }
  | { map: { center: string; nodes: { t: string; items: string[] }[] } }
  | { note: string; tone?: "accent" | "warn" }
  | { mnemonic: { word: string; items: [string, string][]; note?: string } };

export interface LinkRef { label: string; href: string }
export interface Lesson {
  id: string;
  module: string;
  title: string;
  minutes: number;
  objectives: string[];
  intro: string[];
  concepts: Block[];
  detail: Block[];
  mechanism: Block[];
  structures: LinkRef[];
  visual: { text: string; links: LinkRef[] };
  clinical: Block[];
  takeaways: string[];
  refs: string[];
}
