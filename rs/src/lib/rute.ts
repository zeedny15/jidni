import { useSyncExternalStore } from 'react';
/** Rute lewat hash, supaya situs statis bisa dipasang di mana saja dan tetap bisa ditautkan. */
const baca = () => location.hash.replace(/^#\/?/, '');
const langganan = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export function useRute() { const h = useSyncExternalStore(langganan, baca, () => ''), [jalan, cari = ''] = h.split('?'); return { bagian: jalan.split('/').filter(Boolean).map(decodeURIComponent), cari: new URLSearchParams(cari) }; }
export const ke = (p: string) => { location.hash = '#/' + p; };
export const taut = (p: string) => '#/' + p;
