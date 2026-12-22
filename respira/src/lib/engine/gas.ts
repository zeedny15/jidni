/** Pertukaran gas. Tekanan dalam mmHg, kandungan gas dalam mL/dL darah. */
export const PIO2 = (fio2: number, pb = 760) => fio2 * (pb - 47);

/** Persamaan gas alveolus (R = 0,8), bentuk lengkap agar tetap benar pada FiO2 tinggi. */
export const alveolarPO2 = (fio2: number, paco2: number, r = 0.8, pb = 760) => PIO2(fio2, pb) - paco2 * (fio2 + (1 - fio2) / r);

/** PO2 setara kondisi standar: koreksi suhu, pH, PCO2 (Kelman 1966) dan 2,3-DPG (aproksimasi log-linier). */
export function virtualPO2(po2: number, ph = 7.4, pco2 = 40, temp = 37, dpg = 5) {
  return po2 * 10 ** (0.024 * (37 - temp) + 0.4 * (ph - 7.4) + 0.06 * (Math.log10(40) - Math.log10(Math.max(1, pco2))) - 0.035 * (dpg - 5));
}
/** Kurva disosiasi oksihemoglobin, Severinghaus 1979. Hasil 0..1 */
export function satO2(po2: number, ph = 7.4, pco2 = 40, temp = 37, dpg = 5) {
  const p = virtualPO2(Math.max(0, po2), ph, pco2, temp, dpg);
  if (p <= 0) return 0;
  return 1 / (23400 / (p ** 3 + 150 * p) + 1);
}
export function p50(ph = 7.4, pco2 = 40, temp = 37, dpg = 5) {
  let a = 1, b = 120;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (satO2(m, ph, pco2, temp, dpg) < 0.5) a = m; else b = m; }
  return (a + b) / 2;
}
export const o2Content = (po2: number, sat: number, hb = 15) => 1.34 * hb * sat + 0.003 * po2;

export function po2FromContent(c: number, hb = 15, ph = 7.4, pco2 = 40) {
  let a = 0.5, b = 700;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (o2Content(m, satO2(m, ph, pco2), hb) < c) a = m; else b = m; }
  return (a + b) / 2;
}
/** Persamaan pintas: Qs/Qt = (Cc - Ca)/(Cc - Cv), dengan Cv dari prinsip Fick (VO2 250 mL/menit). */
export function pao2FromShunt(pAo2: number, shunt: number, co = 5, vo2 = 250, hb = 15) {
  const s = Math.min(0.95, Math.max(0, shunt));
  const cc = o2Content(pAo2, satO2(pAo2), hb);
  const avd = vo2 / (co * 10);
  const ca = cc - (s * avd) / (1 - s);
  return Math.min(pAo2, po2FromContent(Math.max(0.4, ca), hb));
}
export const shuntFraction = (cc: number, ca: number, cv: number) => (cc - ca) / (cc - cv);

/** pH darah pada PCO2 tertentu: garis bufer + efek Haldane (Hb tereduksi mengikat H+). */
export function bloodPH(pco2: number, sat = 0.97, hb = 15, hco3 = 24.2) {
  let a = 6.6, b = 8;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    const h = hco3 - 30 * (m - 7.4) + 0.2 * hb * (0.97 - sat);
    if (6.1 + Math.log10(h / (0.0307 * pco2)) > m) a = m; else b = m;
  }
  return (a + b) / 2;
}
/** Kandungan CO2 darah utuh (Douglas, Jones & Reed 1988), mL/dL. */
export function co2Content(pco2: number, sat = 0.97, hb = 15) {
  const ph = bloodPH(pco2, sat, hb);
  const pk = 6.086 + 0.042 * (7.4 - ph);
  const plasma = 2.226 * 0.0307 * pco2 * (1 + 10 ** (ph - pk));
  return plasma * (1 - (0.0289 * hb) / ((3.352 - 0.456 * sat) * (8.142 - ph)));
}

export interface Unit { po2: number; pco2: number; sat: number; cO2: number }
/** Gas pada satu unit paru dengan rasio V/Q tertentu (keseimbangan massa Riley-West). */
export function vqUnit(vq: number, { fio2 = 0.21, pvo2 = 40, pvco2 = 45 } = {}): Unit {
  const pi = PIO2(fio2);
  const sv = satO2(pvo2, bloodPH(pvco2, 0.75), pvco2), cvO2 = o2Content(pvo2, sv), cvCO2 = co2Content(pvco2, sv);
  const at = (po2: number, pco2: number): Unit => { const s = satO2(po2, bloodPH(pco2, 0.95), pco2); return { po2, pco2, sat: s, cO2: o2Content(po2, s) }; };
  if (vq < 0.002) return at(pvo2, pvco2);
  if (vq > 500) return at(pi, 0.5);
  const co2For = (po2: number) => {
    const s = satO2(po2);
    let a = 0.2, b = pvco2 + 1;
    for (let i = 0; i < 34; i++) { const m = (a + b) / 2; if (8.63 * (cvCO2 - co2Content(m, s)) > vq * m) a = m; else b = m; }
    return (a + b) / 2;
  };
  let lo = pvo2, hi = pi;
  for (let i = 0; i < 34; i++) {
    const m = (lo + hi) / 2, c = co2For(m), u = at(m, c);
    // O2 yang masuk lewat ventilasi harus sama dengan O2 yang diambil darah kapiler
    if (vq * (pi - m) > 8.63 * (u.cO2 - cvO2)) lo = m; else hi = m;
  }
  const po2 = (lo + hi) / 2;
  return at(po2, co2For(po2));
}

export interface Transit { t: number; po2: number }
/** PO2 darah sepanjang kapiler paru. dl = kapasitas difusi (mL/menit/mmHg), vc = volume kapiler (mL). */
export function capillaryTransit(pAo2: number, dl: number, transit = 0.75, pvo2 = 40, vc = 70, n = 60): Transit[] {
  const out: Transit[] = [{ t: 0, po2: pvo2 }];
  const sub = 12, dt = transit / (n * sub);
  let c = o2Content(pvo2, satO2(pvo2)), p = pvo2;
  for (let i = 1; i <= n; i++) {
    for (let k = 0; k < sub; k++) { c += ((dl / 60) * (pAo2 - p) * dt * 100) / vc; p = Math.min(pAo2, po2FromContent(c)); }
    out.push({ t: (i / n) * transit, po2: p });
  }
  return out;
}
/** Hukum Fick relatif terhadap paru normal (A 70 m2, T 0,6 um). */
export const relativeDiffusion = (area: number, thickness: number, dP: number, dP0 = 60) => (area / 70) * (0.6 / thickness) * (dP / dP0);
