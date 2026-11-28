import type { AnalysisSpec } from '../analysis/specs';
import type { Dataset } from '../data/types';

export type Block =
  | { t: 'p'; text: string }
  | { t: 'list'; items: string[]; ordered?: boolean }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'box'; kind: 'analogi' | 'catatan' | 'salah' | 'lapor' | 'tips'; title?: string; text?: string; items?: string[] };

export interface Quiz { q: string; options: string[]; answer: number; explain: string; tag?: string }

export interface Lab {
  /** A. Contoh kasus */
  kasus: string;
  hipotesis?: string;
  /** B. Persiapan Variable View */
  prep: { head: string[]; rows: string[][] };
  datasetId: string;
  /** C. langkah klik */
  steps: string[];
  tutorialId?: string;
  /** E. hasil output — spesifikasi analisis yang dijalankan live di dataset */
  spec: (ds: Dataset) => AnalysisSpec;
  needsWeight?: string; // nama variabel bobot
  /** F. cara interpretasi */
  interp: string[];
  /** G. kalimat laporan */
  report: string;
  /** H. kesalahan umum */
  mistakes: string[];
}

export interface Section {
  id: string;
  title: string;
  intinya?: string;
  gunanya?: string;
  body: Block[];
  lab?: Lab;
}

export interface Chapter {
  n: number;
  title: string;
  subtitle: string;
  goals: string[];
  intro: { intinya: string; gunanya: string; arah: string };
  sections: Section[];
  summary: string[];
  memo: [string, string][];
  quiz: Quiz[];
  checklist: string[];
}
