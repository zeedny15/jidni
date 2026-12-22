const J: Record<string, string> = {
  putar: 'M8 5.5v13l10.5-6.5z', jeda: 'M8 5.5v13M16 5.5v13', ulang: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4.5v4h4', maju: 'M6 5.5l8.5 6.5L6 18.5zM18 5.5v13', mundur: 'M18 5.5L9.5 12l8.5 6.5zM6 5.5v13',
  label: 'M4 7.5h9l6 4.5-6 4.5H4zM8 12h.01', tembus: 'M3 12s3.4-6 9-6 9 6 9 6-3.4 6-9 6-9-6-9-6zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z', potong: 'M12 3v18M4 6h5v12H4zM15 6h1M19 6h1M15 18h1M19 18h1M20 10v1M20 13v1', bagian: 'M12 3.5l8 4.2-8 4.2-8-4.2zM4 12l8 4.2 8-4.2M4 16.2l8 4.3 8-4.3', kamera: 'M4 9V4.5h4.5M20 9V4.5h-4.5M4 15v4.5h4.5M20 15v4.5h-4.5M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  cari: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20', tutup: 'M6 6l12 12M18 6L6 18', kembali: 'M10 6l-6 6 6 6M4 12h16', lanjut: 'M14 6l6 6-6 6M20 12H4', benar: 'M5 12.5l4.5 4.5L19 7.5', salah: 'M7 7l10 10M17 7L7 17',
};
const ISI = new Set(['putar', 'maju', 'mundur']);
export function Ikon({ n, u = 20 }: { n: string; u?: number }) { return <svg width={u} height={u} viewBox="0 0 24 24" fill={ISI.has(n) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={n === 'jeda' ? 3 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={J[n]} /></svg>; }
