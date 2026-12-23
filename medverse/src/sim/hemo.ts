/** Compact time-varying-elastance model; every number shown to the player comes from here. */
export interface Hemo { hr: number; edv: number; esv: number; sv: number; ef: number; co: number; sys: number; dia: number; map: number; svr: number; lvedp: number; ees: number; ea: number }
export function hemo(hr: number, preload: number, afterload: number, contr: number): Hemo {
  // preload 1 = normal filling, afterload 1 = SVR 1300 dyn·s/cm5, contr 1 = Ees 2.3 mmHg/mL
  const fill = Math.min(1, 1.12 - Math.max(0, hr - 95) * 0.0042), edv = Math.min(210, Math.max(60, (70 + 55 * preload) * fill)), svr = 1300 * afterload, V0 = 12, ees = 2.3 * contr
  const ea = 1.18 * afterload * (hr / 72), sv = Math.max(8, (edv - V0) * (ees / (ees + ea))), esv = edv - sv
  const co = (sv * hr) / 1000, map = Math.max(25, (co * svr) / 80 + 5), pp = Math.min(110, (sv / 1.75) * (0.85 + 0.15 * afterload)), dia = map - pp / 3, sys = dia + pp, lvedp = 2 + 0.55 * Math.exp(0.0205 * (edv - 12))
  return { hr, edv, esv, sv, ef: (sv / edv) * 100, co, sys, dia, map, svr, lvedp, ees, ea }
}
/** Phase in the cycle → LV pressure, aortic pressure, volume. 0 = onset of isovolumic contraction. */
export function wiggers(p: number, h: Hemo) {
  const S = Math.min(0.55, 0.30 * (h.hr / 72) ** 0.55), ic = 0.05, ee = S, ir = 0.08; let lv = h.lvedp, v = h.edv, ao = h.dia
  const run = (q: number) => h.dia + (h.sys * 0.90 - h.dia) * Math.exp(-q * 2.2) * (1 - q * 0.35); if (p < ic) { const k = p / ic; lv = h.lvedp + (h.dia - h.lvedp) * k * k * (3 - 2 * k); ao = run((p + 1 - ee) / (1 - ee + ic)) }
  else if (p < ee) { const k = (p - ic) / (ee - ic); lv = h.dia + (h.sys - h.dia) * Math.sin(k * Math.PI * 0.72) ** 0.9 * (k < 0.7 ? 1 : 1); ao = lv - 1.5; v = h.edv - h.sv * (1 - (1 - k) ** 1.8) } else if (p < ee + ir) { const k = (p - ee) / ir; const p0 = h.dia + (h.sys - h.dia) * Math.sin(Math.PI * 0.72) ** 0.9; lv = p0 * (1 - k) ** 1.6 + 4 * k; v = h.esv; ao = run((p - ee) / (1 - ee + ic)) + 6 * Math.sin(k * Math.PI) - 2 }
  else { const k = (p - ee - ir) / (1 - ee - ir), e = 1 - Math.exp(-k * 7), a = smooth(0.80, 0.97, k); lv = 4 + (h.lvedp - 6) * Math.max(0, k - 0.1) + 2 + 3 * Math.sin(Math.min(1, Math.max(0, (k - 0.82) / 0.18)) * Math.PI); v = h.esv + h.sv * (0.78 * e + 0.22 * a); ao = run((p - ee) / (1 - ee + ic)) }
  return { lv, ao: Math.max(ao, lv < ao ? ao : lv - 1), v }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
