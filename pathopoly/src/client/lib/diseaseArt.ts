/**
 * Ilustrasi organ/penyakit untuk 22 petak penyakit.
 * Sumber: Servier Medical Art (https://smart.servier.com) — lisensi CC BY 4.0
 * (https://creativecommons.org/licenses/by/4.0/). Perubahan: dipotong, diberi ruang, diperkecil
 * ke 256 px dan dikonversi ke WebP; gambar osteoporosis dipotong menjadi lingkaran.
 */
const files = import.meta.glob('../assets/penyakit/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const DISEASE_ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace(/\.webp$/, ''), url]),
);

/** URL gambar untuk id penyakit (lihat DISEASES di engine/data.ts) */
export const diseaseArt = (id?: string | null): string | undefined => (id ? DISEASE_ART[id] : undefined);

export const ART_LICENSE = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' };
export const ART_AUTHOR = { name: 'Servier Medical Art', url: 'https://smart.servier.com' };

/** Judul asli gambar dan halaman sumbernya, untuk atribusi */
export const ART_CREDITS: Record<string, { title: string; source: string }> = {
  "ima": { title: "Myocardial infarction – Anteroseptal infarct", source: "https://smart.servier.com/smart_image/myocardial-infarction-anteroseptal-infarct/" },
  "gagal-jantung": { title: "Left Ventricular Remodeling Following Myocardial Infarction", source: "https://smart.servier.com/smart_image/smart-myocardial-infarction/" },
  "asma": { title: "Inflamed bronchus", source: "https://smart.servier.com/smart_image/bronchi-section/" },
  "ppok": { title: "Emphysema", source: "https://smart.servier.com/smart_image/emphysema/" },
  "pneumonia": { title: "Lungs", source: "https://smart.servier.com/smart_image/lungs-11/" },
  "dm2": { title: "Pancreas", source: "https://smart.servier.com/smart_image/pancreas/" },
  "graves": { title: "Thyroid – Front view", source: "https://smart.servier.com/smart_image/thyroid/" },
  "cushing": { title: "Kidney with adrenal gland", source: "https://smart.servier.com/smart_image/adrenal/" },
  "hepatitis-b": { title: "Hepatitis virus", source: "https://smart.servier.com/smart_image/hepatitis-virus/" },
  "sirosis": { title: "Cirrhosis of the liver", source: "https://smart.servier.com/smart_image/cirrhosis-of-the-liver/" },
  "ulkus": { title: "Stomach ulcer", source: "https://smart.servier.com/smart_image/stomach-ulcer/" },
  "pgk": { title: "Nephropathy", source: "https://smart.servier.com/smart_image/nephropathy/" },
  "nefrotik": { title: "Afferent arteriole", source: "https://smart.servier.com/smart_image/afferent-arteriole/" },
  "bsk": { title: "Urinary tract", source: "https://smart.servier.com/smart_image/urinary-tract/" },
  "stroke": { title: "Ischemic Stroke", source: "https://smart.servier.com/smart_image/stroke-overview/" },
  "epilepsi": { title: "EEG – Electrods", source: "https://smart.servier.com/smart_image/eeg-overview/" },
  "meningitis": { title: "Meningitis", source: "https://smart.servier.com/smart_image/meningitis/" },
  "adb": { title: "Erythrocyte", source: "https://smart.servier.com/smart_image/erythrocyte-protein/" },
  "tb": { title: "Bacterium", source: "https://smart.servier.com/smart_image/smart-bacterium/" },
  "dbd": { title: "Anophele", source: "https://smart.servier.com/smart_image/anophele/" },
  "ar": { title: "Rheumatoid arthritis", source: "https://smart.servier.com/smart_image/arthritis/" },
  "osteoporosis": { title: "Osteoporosis", source: "https://smart.servier.com/smart_image/smart-osteoporosis-ov/" },
};
