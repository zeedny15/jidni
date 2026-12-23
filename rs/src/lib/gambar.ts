import jenis from '../content/gambar.json';
/** Label "Model anatomi" atau "Ilustrasi, tidak sesuai skala" untuk gambar diam, dicatat saat gambar dipotret. */
export const jenisGambar = (alamat: string) => (jenis as Record<string, string>)[alamat.replace(/^.*\/|\.webp$/g, '')] ?? '';
