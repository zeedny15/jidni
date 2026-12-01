// Grafik SVG bergaya SPSS (histogram, Q-Q, boxplot, scatter, bar, pie, line).
import { ChartSpec, XYSeries } from '../../analysis/output';
import { dnorm } from '../../engine/distributions';
import { useStore } from '../../store';

const W = 520, H = 340, M = { l: 62, r: 20, t: 18, b: 52 };
const PW = W - M.l - M.r, PH = H - M.t - M.b;
const FILL = '#1f5f9e', LIGHT = '#c9daf0';
const PALETTE = ['#1f5f9e', '#e0812b', '#3f9142', '#c0392b', '#7d5bb5', '#8c6d1f'];

function niceTicks(lo: number, hi: number, n = 6): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
  if (lo === hi) { lo -= 1; hi += 1; }
  const step0 = (hi - lo) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  // mulai dari kelipatan step ≤ lo dan berakhir pada kelipatan step ≥ hi → rentang data selalu tercakup
  for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step - 1e-9; v += step) out.push(Number(v.toFixed(10)));
  if (out[out.length - 1] < hi - 1e-9) out.push(Number((out[out.length - 1] + step).toFixed(10)));
  return out;
}
function useFmt() {
  const dec = useStore((s) => s.settings.decimal);
  return (v: number) => { const s = Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? (Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1)) : Number.isInteger(v) ? v.toFixed(0) : v.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''); return dec === ',' ? s.replace('.', ',') : s; };
}

function Axes({ xs, ys, sx, sy, xLabel, yLabel, catLabels }: { xs: number[]; ys: number[]; sx: (v: number) => number; sy: (v: number) => number; xLabel?: string; yLabel?: string; catLabels?: { x: number; label: string }[] }) {
  const f = useFmt();
  ys = ys.filter((y) => sy(y) >= M.t - 0.5 && sy(y) <= M.t + PH + 0.5);
  xs = xs.filter((x) => sx(x) >= M.l - 0.5 && sx(x) <= M.l + PW + 0.5);
  return (
    <g fontSize="11" fontFamily="Arial" fill="#333">
      <rect x={M.l} y={M.t} width={PW} height={PH} fill="#fff" stroke="#999" />
      {ys.map((y) => <g key={'y' + y}><line x1={M.l} x2={M.l + PW} y1={sy(y)} y2={sy(y)} stroke="#e5e5e5" /><line x1={M.l - 4} x2={M.l} y1={sy(y)} y2={sy(y)} stroke="#666" /><text x={M.l - 7} y={sy(y) + 4} textAnchor="end">{f(y)}</text></g>)}
      {!catLabels && xs.map((x) => <g key={'x' + x}><line x1={sx(x)} x2={sx(x)} y1={M.t + PH} y2={M.t + PH + 4} stroke="#666" /><text x={sx(x)} y={M.t + PH + 16} textAnchor="middle">{f(x)}</text></g>)}
      {catLabels?.map((c, i) => <text key={i} x={c.x} y={M.t + PH + 16} textAnchor="middle">{c.label.length > 14 ? c.label.slice(0, 13) + '…' : c.label}</text>)}
      {xLabel && <text x={M.l + PW / 2} y={H - 10} textAnchor="middle" fontSize="12">{xLabel}</text>}
      {yLabel && <text transform={`translate(14 ${M.t + PH / 2}) rotate(-90)`} textAnchor="middle" fontSize="12">{yLabel}</text>}
    </g>
  );
}

export function Chart({ spec }: { spec: ChartSpec }) {
  const f = useFmt();
  const svg = (children: React.ReactNode, extra?: React.ReactNode) => (
    <div className="inline-block border border-[#d5d9de] bg-[#f7f8fa] p-2 rounded-sm">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" style={{ maxWidth: '100%', height: 'auto' }}>{children}</svg>
      {extra}
    </div>
  );
  switch (spec.type) {
    case 'histogram': {
      const v = spec.values;
      if (!v.length) return null;
      const mn = Math.min(...v), mx = Math.max(...v);
      const k = Math.max(5, Math.min(15, Math.ceil(Math.log2(v.length) + 1) + 1));
      const ticksX = niceTicks(mn, mx, k);
      const bw = ticksX.length > 1 ? ticksX[1] - ticksX[0] : 1;
      const start = Math.floor(mn / bw) * bw;
      const nb = Math.max(1, Math.ceil((mx - start) / bw + 1e-9));
      const bins = Array.from({ length: nb }, (_, i) => ({ lo: start + i * bw, n: 0 }));
      v.forEach((x) => { let i = Math.floor((x - start) / bw); if (i >= nb) i = nb - 1; bins[i].n++; });
      const maxN = Math.max(...bins.map((b) => b.n), spec.normal ? (spec.normal.n * bw * dnorm(0)) / spec.normal.sd : 0);
      const lo = start, hi = start + nb * bw;
      const sx = (x: number) => M.l + ((x - lo) / (hi - lo)) * PW;
      const ys = niceTicks(0, maxN * 1.1, 5);
      const ymax = ys[ys.length - 1] || 1;
      const sy = (y: number) => M.t + PH - (y / ymax) * PH;
      const curve = spec.normal ? Array.from({ length: 80 }, (_, i) => { const x = lo + ((hi - lo) * i) / 79; return `${sx(x)},${sy((spec.normal!.n * bw * dnorm((x - spec.normal!.mean) / spec.normal!.sd)) / spec.normal!.sd)}`; }).join(' ') : '';
      return svg(<>
        <Axes xs={niceTicks(lo, hi, 7)} ys={ys} sx={sx} sy={sy} xLabel={spec.xLabel} yLabel="Frequency" />
        {bins.map((b, i) => <rect key={i} x={sx(b.lo)} y={sy(b.n)} width={Math.max(0, sx(b.lo + bw) - sx(b.lo))} height={M.t + PH - sy(b.n)} fill={LIGHT} stroke={FILL} />)}
        {curve && <polyline points={curve} fill="none" stroke="#111" strokeWidth="1.6" />}
        {spec.normal && <text x={W - M.r - 4} y={M.t + 14} textAnchor="end" fontSize="11" fontFamily="Arial">{`Mean = ${f(spec.normal.mean)}  Std. Dev. = ${f(spec.normal.sd)}  N = ${spec.normal.n}`}</text>}
      </>);
    }
    case 'qq':
    case 'detrended': {
      const pts = spec.points;
      if (!pts.length) return null;
      const xs0 = pts.map((p) => p.x), ys0 = pts.map((p) => p.y);
      const pad = (a: number, b: number) => { const d = (b - a) * 0.08 || 1; return [a - d, b + d]; };
      const [xl, xh] = pad(Math.min(...xs0), Math.max(...xs0));
      let [yl, yh] = pad(Math.min(...ys0), Math.max(...ys0));
      if (spec.type === 'qq') { const l = spec.line; const ya = l.a + l.b * xl, yb = l.a + l.b * xh; yl = Math.min(yl, ya, yb); yh = Math.max(yh, ya, yb); }
      else { yl = Math.min(yl, -0.2); yh = Math.max(yh, 0.2); }
      const sx = (x: number) => M.l + ((x - xl) / (xh - xl)) * PW;
      const sy = (y: number) => M.t + PH - ((y - yl) / (yh - yl)) * PH;
      const line = spec.type === 'qq' ? <line x1={sx(xl)} y1={sy(spec.line.a + spec.line.b * xl)} x2={sx(xh)} y2={sy(spec.line.a + spec.line.b * xh)} stroke="#111" strokeWidth="1.3" /> : <line x1={sx(xl)} x2={sx(xh)} y1={sy(0)} y2={sy(0)} stroke="#111" />;
      return svg(<>
        <Axes xs={niceTicks(xl, xh)} ys={niceTicks(yl, yh, 5)} sx={sx} sy={sy} xLabel={spec.xLabel} yLabel={spec.type === 'qq' ? spec.yLabel : 'Dev from Normal'} />
        {line}
        {pts.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3.6" fill="none" stroke={FILL} strokeWidth="1.4" />)}
      </>);
    }
    case 'boxplot': {
      const gs = spec.groups;
      if (!gs.length) return null;
      const all = gs.flatMap((g) => [g.min, g.max, ...g.outliers.map((o) => o.v)]);
      const lo0 = Math.min(...all), hi0 = Math.max(...all), d = (hi0 - lo0) * 0.1 || 1;
      const ys = niceTicks(lo0 - d, hi0 + d, 6);
      const yl = ys[0], yh = ys[ys.length - 1];
      const sy = (y: number) => M.t + PH - ((y - yl) / (yh - yl)) * PH;
      const slot = PW / gs.length;
      const cx = (i: number) => M.l + slot * (i + 0.5);
      const bw = Math.min(70, slot * 0.45);
      return svg(<>
        <Axes xs={[]} ys={ys} sx={(x) => x} sy={sy} xLabel={spec.xLabel} yLabel={spec.yLabel} catLabels={gs.map((g, i) => ({ x: cx(i), label: g.label }))} />
        {gs.map((g, i) => (
          <g key={i} stroke="#111" strokeWidth="1.1">
            <line x1={cx(i)} x2={cx(i)} y1={sy(g.max)} y2={sy(g.q3)} /><line x1={cx(i)} x2={cx(i)} y1={sy(g.q1)} y2={sy(g.min)} />
            <line x1={cx(i) - bw / 4} x2={cx(i) + bw / 4} y1={sy(g.max)} y2={sy(g.max)} /><line x1={cx(i) - bw / 4} x2={cx(i) + bw / 4} y1={sy(g.min)} y2={sy(g.min)} />
            <rect x={cx(i) - bw / 2} y={sy(g.q3)} width={bw} height={Math.max(1, sy(g.q1) - sy(g.q3))} fill={LIGHT} />
            <line x1={cx(i) - bw / 2} x2={cx(i) + bw / 2} y1={sy(g.med)} y2={sy(g.med)} strokeWidth="2.4" />
            {g.outliers.map((o, k) => <g key={k}>{o.extreme ? <text x={cx(i)} y={sy(o.v) + 4} textAnchor="middle" fontSize="13" stroke="none" fill="#111">*</text> : <circle cx={cx(i)} cy={sy(o.v)} r="3.4" fill="#fff" />}<text x={cx(i) + 7} y={sy(o.v) + 4} fontSize="10" stroke="none" fill="#333">{o.c}</text></g>)}
          </g>
        ))}
      </>);
    }
    case 'scatter': {
      const pts = spec.points;
      if (!pts.length) return null;
      const pad = (a: number, b: number) => { const dd = (b - a) * 0.08 || 1; return [a - dd, b + dd]; };
      const [xl, xh] = pad(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)));
      const [yl, yh] = pad(Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)));
      const sx = (x: number) => M.l + ((x - xl) / (xh - xl)) * PW;
      const sy = (y: number) => M.t + PH - ((y - yl) / (yh - yl)) * PH;
      const groups = [...new Set(pts.map((p) => p.g).filter(Boolean))] as string[];
      return svg(<>
        <Axes xs={niceTicks(xl, xh)} ys={niceTicks(yl, yh, 5)} sx={sx} sy={sy} xLabel={spec.xLabel} yLabel={spec.yLabel} />
        {spec.fit && <line x1={sx(xl)} y1={sy(spec.fit.a + spec.fit.b * xl)} x2={sx(xh)} y2={sy(spec.fit.a + spec.fit.b * xh)} stroke="#c0392b" strokeWidth="1.6" />}
        {pts.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3.8" fill="none" stroke={p.g ? PALETTE[groups.indexOf(p.g) % PALETTE.length] : FILL} strokeWidth="1.5" />)}
        {spec.fit && <text x={W - M.r - 6} y={M.t + 14} textAnchor="end" fontSize="11" fontFamily="Arial" fill="#c0392b">{`y = ${f(spec.fit.a)} + ${f(spec.fit.b)}x   R² Linear = ${f(Number(spec.fit.r2.toFixed(3)))}`}</text>}
        {groups.map((g, i) => <g key={g}><circle cx={M.l + 10 + i * 110} cy={M.t + 12} r="4" fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="1.5" /><text x={M.l + 18 + i * 110} y={M.t + 16} fontSize="11">{g}</text></g>)}
      </>);
    }
    case 'bar':
    case 'line': {
      const bars = spec.type === 'bar' ? spec.bars : spec.points.map((p) => ({ label: p.label, value: p.value, group: p.group }));
      const cats = [...new Set(bars.map((b) => b.label))];
      const groups = [...new Set(bars.map((b) => b.group).filter(Boolean))] as string[];
      const maxV = Math.max(...bars.map((b) => b.value), 0);
      const minV = spec.type === 'line' ? Math.min(...bars.map((b) => b.value)) : 0;
      const ys = niceTicks(spec.type === 'line' ? minV - (maxV - minV) * 0.15 : 0, maxV * 1.1 || 1, 5);
      const yl = ys[0], yh = ys[ys.length - 1];
      const sy = (y: number) => M.t + PH - ((y - yl) / (yh - yl)) * PH;
      const slot = PW / cats.length;
      const cx = (i: number) => M.l + slot * (i + 0.5);
      const ng = Math.max(1, groups.length);
      const bw = Math.min(60, (slot * 0.7) / ng);
      return svg(<>
        <Axes xs={[]} ys={ys} sx={(x) => x} sy={sy} xLabel={spec.xLabel} yLabel={spec.yLabel} catLabels={cats.map((c, i) => ({ x: cx(i), label: c }))} />
        {spec.type === 'bar' ? bars.map((b, i) => { const ci = cats.indexOf(b.label), gi = b.group ? groups.indexOf(b.group) : 0; const x = cx(ci) - (bw * ng) / 2 + gi * bw; return <g key={i}><rect x={x} y={sy(b.value)} width={bw - 2} height={sy(yl) - sy(b.value)} fill={b.group ? PALETTE[gi % PALETTE.length] : LIGHT} stroke={FILL} /><text x={x + bw / 2 - 1} y={sy(b.value) - 3} textAnchor="middle" fontSize="10">{f(b.value)}</text></g>; })
          : (groups.length ? groups : [undefined]).map((g, gi) => { const bs = bars.filter((b) => b.group === g); const col = PALETTE[gi % PALETTE.length]; return <g key={gi}><polyline points={bs.map((b) => `${cx(cats.indexOf(b.label))},${sy(b.value)}`).join(' ')} fill="none" stroke={col} strokeWidth="2" />{bs.map((b, i) => <g key={i}><circle cx={cx(cats.indexOf(b.label))} cy={sy(b.value)} r="4" fill={col} />{!groups.length && <text x={cx(cats.indexOf(b.label))} y={sy(b.value) - 8} textAnchor="middle" fontSize="10">{f(b.value)}</text>}</g>)}</g>; })}
        {groups.map((g, i) => <g key={g}><rect x={M.l + 8 + i * 120} y={M.t + 6} width="10" height="10" fill={PALETTE[i % PALETTE.length]} /><text x={M.l + 22 + i * 120} y={M.t + 15} fontSize="11">{g}</text></g>)}
      </>);
    }
    case 'xy': {
      const all = spec.series.flatMap((se) => [...se.points, ...(se.marks ?? [])]);
      if (!all.length) return null;
      const pad = (a: number, b: number) => { const dd = (b - a) * 0.05 || 1; return [a - dd, b + dd]; };
      const [xl, xh] = spec.xRange ?? pad(Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x)));
      const [yl, yh] = spec.yRange ?? pad(Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y)));
      const sx = (x: number) => M.l + ((x - xl) / (xh - xl)) * PW;
      const sy = (y: number) => M.t + PH - ((y - yl) / (yh - yl)) * PH;
      const path = (se: XYSeries) => {
        const pts = se.points;
        if (!se.step) return pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');
        const out: string[] = [];
        pts.forEach((p, i) => { if (i > 0) out.push(`${sx(p.x)},${sy(pts[i - 1].y)}`); out.push(`${sx(p.x)},${sy(p.y)}`); });
        return out.join(' ');
      };
      const multi = spec.series.length > 1;
      return svg(<>
        <Axes xs={spec.catX ? [] : niceTicks(xl, xh)} ys={niceTicks(yl, yh, 5)} sx={sx} sy={sy} xLabel={spec.xLabel} yLabel={spec.yLabel} catLabels={spec.catX?.map((c, i) => ({ x: sx(i + 1), label: c }))} />
        {spec.diagonal && <line x1={sx(xl)} y1={sy(xl)} x2={sx(xh)} y2={sy(xh)} stroke="#999" strokeDasharray="4 3" />}
        {spec.series.map((se, i) => {
          const col = PALETTE[i % PALETTE.length];
          return <g key={i}>
            {!se.noLine && <polyline points={path(se)} fill="none" stroke={col} strokeWidth="1.8" strokeDasharray={se.dashed ? '5 4' : undefined} />}
            {se.dots && se.points.map((p, j) => <circle key={j} cx={sx(p.x)} cy={sy(p.y)} r="3.5" fill={se.noLine ? 'none' : col} stroke={col} strokeWidth="1.5" />)}
            {se.marks?.map((p, j) => <g key={'m' + j} stroke={col} strokeWidth="1.4"><line x1={sx(p.x)} x2={sx(p.x)} y1={sy(p.y) - 5} y2={sy(p.y) + 5} /><line x1={sx(p.x) - 4} x2={sx(p.x) + 4} y1={sy(p.y)} y2={sy(p.y)} /></g>)}
          </g>;
        })}
        {multi && spec.series.map((se, i) => <g key={'lg' + i} fontSize="11" fontFamily="Arial"><line x1={W - M.r - 150} x2={W - M.r - 132} y1={M.t + 14 + i * 16} y2={M.t + 14 + i * 16} stroke={PALETTE[i % PALETTE.length]} strokeWidth="2" strokeDasharray={se.dashed ? '5 4' : undefined} /><text x={W - M.r - 128} y={M.t + 18 + i * 16}>{se.name.length > 20 ? se.name.slice(0, 19) + '…' : se.name}</text></g>)}
      </>);
    }
    case 'errorbar': {
      const it = spec.items;
      if (!it.length) return null;
      const cats = [...new Set(it.map((b) => b.label))];
      const groups = [...new Set(it.map((b) => b.group).filter(Boolean))] as string[];
      const lo = Math.min(...it.map((b) => b.lo)), hi = Math.max(...it.map((b) => b.hi));
      const ys = niceTicks(lo - (hi - lo) * 0.1, hi + (hi - lo) * 0.1, 5);
      const yl = ys[0], yh = ys[ys.length - 1];
      const sy = (y: number) => M.t + PH - ((y - yl) / (yh - yl)) * PH;
      const slot = PW / cats.length;
      const ng = Math.max(1, groups.length);
      const cx = (b: { label: string; group?: string }) => M.l + slot * (cats.indexOf(b.label) + 0.5) + (ng > 1 ? ((b.group ? groups.indexOf(b.group) : 0) - (ng - 1) / 2) * Math.min(24, slot / (ng + 1)) : 0);
      return svg(<>
        <Axes xs={[]} ys={ys} sx={(x) => x} sy={sy} xLabel={spec.xLabel} yLabel={spec.yLabel} catLabels={cats.map((c, i) => ({ x: M.l + slot * (i + 0.5), label: c }))} />
        {it.map((b, i) => { const x = cx(b); const col = b.group ? PALETTE[groups.indexOf(b.group) % PALETTE.length] : FILL; return <g key={i} stroke={col} strokeWidth="1.6"><line x1={x} x2={x} y1={sy(b.lo)} y2={sy(b.hi)} /><line x1={x - 6} x2={x + 6} y1={sy(b.lo)} y2={sy(b.lo)} /><line x1={x - 6} x2={x + 6} y1={sy(b.hi)} y2={sy(b.hi)} /><circle cx={x} cy={sy(b.mean)} r="3.5" fill={col} /></g>; })}
        {groups.map((g, i) => <g key={g}><rect x={M.l + 8 + i * 120} y={M.t + 6} width="10" height="10" fill={PALETTE[i % PALETTE.length]} /><text x={M.l + 22 + i * 120} y={M.t + 15} fontSize="11">{g}</text></g>)}
      </>);
    }
    case 'pie': {
      const tot = spec.slices.reduce((a, b) => a + b.value, 0) || 1;
      let ang = -Math.PI / 2;
      const cx = 200, cy = H / 2, r = 120;
      return svg(<>
        {spec.slices.map((s, i) => {
          const a2 = ang + (2 * Math.PI * s.value) / tot;
          const large = a2 - ang > Math.PI ? 1 : 0;
          const p = s.value === tot ? <circle key={i} cx={cx} cy={cy} r={r} fill={PALETTE[i % PALETTE.length]} stroke="#fff" /> : <path key={i} d={`M${cx},${cy} L${cx + r * Math.cos(ang)},${cy + r * Math.sin(ang)} A${r},${r} 0 ${large} 1 ${cx + r * Math.cos(a2)},${cy + r * Math.sin(a2)} Z`} fill={PALETTE[i % PALETTE.length]} stroke="#fff" />;
          ang = a2;
          return p;
        })}
        {spec.slices.map((s, i) => <g key={'l' + i} fontSize="12" fontFamily="Arial"><rect x={360} y={40 + i * 22} width="12" height="12" fill={PALETTE[i % PALETTE.length]} /><text x={378} y={51 + i * 22}>{s.label} ({f(Number(((100 * s.value) / tot).toFixed(1)))}%)</text></g>)}
      </>);
    }
  }
}
