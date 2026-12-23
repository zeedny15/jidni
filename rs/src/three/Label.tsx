import { forwardRef, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import type { Param, Ruas, SetAdegan, Waktu } from './inti';

export interface PelukisLabel { ganti: (s: SetAdegan) => void; lukis: (s: SetAdegan, r: Ruas, p: Param, w: Waktu, c: THREE.PerspectiveCamera, lebar: number, tinggi: number, nyala: boolean, ruang: { kiri: number; kanan: number; bawah: number }) => void }
interface Butir { id: string; el: HTMLDivElement; g: SVGPolylineElement; g2: SVGPolylineElement; d: SVGCircleElement; w: number; h: number; x: number; y: number; ax: number; ay: number; sisi: number; tampak: number }
const NS = 'http://www.w3.org/2000/svg', v = new THREE.Vector3();
const silang = (a: Butir, b: Butir) => { const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); const A = [a.x, a.y, a.ax, a.ay], B = [b.x, b.y, b.ax, b.ay]; return o(A[0], A[1], A[2], A[3], B[0], B[1]) !== o(A[0], A[1], A[2], A[3], B[2], B[3]) && o(B[0], B[1], B[2], B[3], A[0], A[1]) !== o(B[0], B[1], B[2], B[3], A[2], A[3]); };

/** Label di tepi kanvas dengan garis penunjuk. Urutan label diatur supaya garisnya tidak bersilangan. */
export const LapisLabel = forwardRef<PelukisLabel, { saatPilih?: (id: string) => void }>(function LapisLabel({ saatPilih }, ref) {
  const pilih = useRef(saatPilih); pilih.current = saatPilih;
  const kotak = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), daftar = useRef<Butir[]>([]), kunci = useRef('');
  useImperativeHandle(ref, () => {
    const kosongkan = () => { daftar.current.forEach((b) => { b.el.remove(); b.g.remove(); b.g2.remove(); b.d.remove(); }); daftar.current = []; kunci.current = ''; };
    return {
      ganti: kosongkan,
      lukis(s, r, p, w, cam, L, T, nyala, rg) {
        if (!kotak.current || !svg.current) return; const hp = L < 620, maks = hp ? 4 : 8, k = nyala ? s.constructor.name + r.i + (hp ? 'h' : 'd') : '';
        if (k !== kunci.current) {
          kosongkan(); kunci.current = k; if (!nyala) return;
          for (const id of r.label.slice(0, maks)) {
            const j = s.jangkar[id]; if (!j) { console.warn('label tidak ada:', id); continue; }
            const el = document.createElement(pilih.current ? 'button' : 'div') as HTMLDivElement; el.className = pilih.current ? 'lbl lbl-tombol' : 'lbl'; el.textContent = j.teks; if (pilih.current) el.addEventListener('click', () => pilih.current?.(id)); kotak.current.append(el);
            const g2 = document.createElementNS(NS, 'polyline'), g = document.createElementNS(NS, 'polyline'), d = document.createElementNS(NS, 'circle'); g2.setAttribute('class', 'gl2'); g.setAttribute('class', 'gl'); d.setAttribute('class', 'gt'); d.setAttribute('r', '3.4'); svg.current.append(g2, g, d);
            daftar.current.push({ id, el, g, g2, d, w: el.offsetWidth, h: el.offsetHeight, x: 0, y: 0, ax: 0, ay: 0, sisi: 0, tampak: 0 });
          }
        }
        const B = daftar.current; if (!B.length) return; const mv = Math.min(1, Math.max(0, (w.tl - 0.25) / 0.6));
        for (const b of B) { const ok = s.jangkar[b.id].di(v, p, w) !== false; v.project(cam); b.ax = (v.x * 0.5 + 0.5) * L; b.ay = (-v.y * 0.5 + 0.5) * T; b.tampak = ok && v.z < 1 && b.ax > -20 && b.ax < L + 20 && b.ay > -20 && b.ay < T + 20 ? 1 : 0; }
        const ada = B.filter((b) => b.tampak).sort((a, b) => a.ax - b.ax); const n = ada.length;
        // sisi tetap selama langkah berjalan supaya label tidak melompat
        if (ada.some((b) => b.sisi === 0)) ada.forEach((b, i) => { b.sisi = i < Math.ceil(n / 2) ? -1 : 1; if (n === 1) b.sisi = b.ax < (L + rg.kiri - rg.kanan) / 2 ? -1 : 1; });
        const atas = hp ? 50 : 66, bawah = T - (hp ? 24 : 22) - rg.bawah, tepi = hp ? 8 : 20, tKi = tepi + rg.kiri, tKa = tepi + rg.kanan;
        for (const sisi of [-1, 1]) {
          const q = ada.filter((b) => b.sisi === sisi).sort((a, b) => a.ay - b.ay); if (!q.length) continue;
          let y = atas; for (const b of q) { b.y = Math.max(y, b.ay - b.h / 2); y = b.y + b.h + 8; }
          let lebih = y - 8 - bawah; if (lebih > 0) for (let i = q.length - 1, m = bawah; i >= 0; i--) { q[i].y = Math.max(atas, Math.min(q[i].y, m - q[i].h)); m = q[i].y - 8; }
          for (const b of q) { b.x = sisi < 0 ? tKi + b.w : L - tKa - b.w; b.y += b.h / 2; }
          for (let u = 0; u < 12; u++) { let tukar = false; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) if (silang(q[i], q[j])) { const a = q[i].y; q[i].y = q[j].y; q[j].y = a; tukar = true; } if (!tukar) break; }
        }
        for (const b of B) {
          const o = b.tampak ? mv : 0; b.el.style.opacity = b.g.style.opacity = b.g2.style.opacity = b.d.style.opacity = String(o); if (!b.tampak) continue;
          b.el.style.transform = `translate(${(b.sisi < 0 ? tKi : L - tKa - b.w).toFixed(1)}px,${(b.y - b.h / 2).toFixed(1)}px)`;
          const arah = b.sisi < 0 ? 1 : -1, jarak = (b.ax - b.x) * arah, dy = b.ay - b.y, tutup = jarak < 4 && Math.abs(dy) < b.h / 2 + 5;
          // titik di balik label: garis keluar dari tepi atas atau bawah; titik yang sangat dekat: garis lurus tanpa siku
          const awal = jarak < 4 ? [b.x - arah * Math.min(b.w - 12, Math.max(12, -jarak)), b.y + Math.sign(dy) * b.h / 2] : [b.x, b.y];
          const pts = tutup ? '' : [awal, ...(jarak > 26 ? [[b.x + 12 * arah, b.y]] : []), [b.ax, b.ay]].map((q) => q.map((c) => c.toFixed(1)).join(',')).join(' ');
          b.g.setAttribute('points', pts); b.g2.setAttribute('points', pts); b.d.setAttribute('cx', b.ax.toFixed(1)); b.d.setAttribute('cy', b.ay.toFixed(1)); if (tutup) b.d.style.opacity = '0';
        }
      },
    };
  }, []);
  return <div className="lapis-label" aria-hidden={saatPilih ? undefined : true}><svg ref={svg} /><div ref={kotak} /></div>;
});
