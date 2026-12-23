import jenis from '../content/gambar.json';
/** Label "Model anatomi" atau "Ilustrasi, tidak sesuai skala" untuk gambar diam, dicatat saat gambar dipotret. */
export const jenisGambar = (nama: string) => (jenis as Record<string, string>)[nama] ?? '';
/** Alamat gambar diam. Pada versi satu berkas gambarnya sudah tertanam. */
export const srcGambar = (nama: string) => { const p = `gambar/${nama}.webp`, b = window.__ASET__?.[p]; return b ? `data:image/webp;base64,${b}` : `./${p}`; };
