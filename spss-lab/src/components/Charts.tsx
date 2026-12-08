import { Chart } from '../analysis/output';
import { normPdf } from '../lib/dist';

const W = 440, H = 300, M = { l: 56, r: 16, t: 34, b: 44 };
const iw = W - M.l - M.r, ih = H - M.t - M.b;

function ticks(lo: number, hi: number, n = 5) {
  const raw = (hi - lo) / n || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}
const fmt = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString('en-US') : String(+v.toFixed(2)));

function Frame({ title, xlab, ylab, xt, yt, sx, sy, children, extra }: any) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="bg-white border border-[#c9cfd8]" style={{ fontFamily: 'Arial', fontSize: 11 }}>
      <text x={W / 2} y={18} textAnchor="middle" fontWeight="bold" fontSize={12}>{title}</text>
      <rect x={M.l} y={M.t} width={iw} height={ih} fill="#f7f9fc" stroke="#999" />
      {yt.map((t: number) => <g key={'y' + t}><line x1={M.l} x2={M.l + iw} y1={sy(t)} y2={sy(t)} stroke="#e3e7ee" /><text x={M.l - 5} y={sy(t) + 4} textAnchor="end">{fmt(t)}</text></g>)}
      {xt.map((t: number) => <text key={'x' + t} x={sx(t)} y={M.t + ih + 15} textAnchor="middle">{fmt(t)}</text>)}
      <text x={M.l + iw / 2} y={H - 8} textAnchor="middle">{xlab}</text>
      <text transform={`translate(14 ${M.t + ih / 2}) rotate(-90)`} textAnchor="middle">{ylab}</text>
      {children}
      {extra}
    </svg>
  );
}

export function ChartView({ c }: { c: Chart }) {
  if (c.type === 'histogram') {
    const lo = c.bins[0].x0, hi = c.bins[c.bins.length - 1].x1;
    const bw = c.bins[0].x1 - c.bins[0].x0;
    const maxC = Math.max(...c.bins.map((b) => b.count), c.n * bw * normPdf(0) / c.sd);
    const sx = (x: number) => M.l + ((x - lo) / (hi - lo)) * iw;
    const sy = (y: number) => M.t + ih - (y / (maxC * 1.08)) * ih;
    const curve: string[] = [];
    for (let k = 0; k <= 80; k++) { const x = lo + ((hi - lo) * k) / 80; curve.push(`${sx(x)},${sy((c.n * bw * normPdf((x - c.mean) / c.sd)) / c.sd)}`); }
    return (
      <Frame title={c.title} xlab={c.varLabel} ylab="Frequency" xt={ticks(lo, hi)} yt={ticks(0, maxC * 1.08)} sx={sx} sy={sy}
        extra={<text x={M.l + iw - 4} y={M.t + 14} textAnchor="end" fontSize={10}>{`Mean = ${c.mean.toFixed(2)}  Std. Dev. = ${c.sd.toFixed(3)}  N = ${c.n}`}</text>}>
        {c.bins.map((b, i) => <rect key={i} x={sx(b.x0)} y={sy(b.count)} width={Math.max(0, sx(b.x1) - sx(b.x0))} height={sy(0) - sy(b.count)} fill="#7f9fd0" stroke="#2d3f63" strokeWidth={0.7} />)}
        <polyline points={curve.join(' ')} fill="none" stroke="#111" strokeWidth={1.4} />
      </Frame>
    );
  }
  if (c.type === 'qq') {
    const xs = c.points.map((p) => p.x);
    const lo = Math.min(...xs), hi = Math.max(...xs);
    const zlo = Math.min(-3, ...c.points.map((p) => p.z)), zhi = Math.max(3, ...c.points.map((p) => p.z));
    const sx = (x: number) => M.l + ((x - lo) / (hi - lo || 1)) * iw;
    const sy = (z: number) => M.t + ih - ((z - zlo) / (zhi - zlo)) * ih;
    const ex = (x: number) => (x - c.mean) / c.sd;
    return (
      <Frame title={c.title} xlab="Observed Value" ylab="Expected Normal" xt={ticks(lo, hi)} yt={ticks(zlo, zhi)} sx={sx} sy={sy}>
        <line x1={sx(lo)} y1={sy(ex(lo))} x2={sx(hi)} y2={sy(ex(hi))} stroke="#111" />
        {c.points.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.z)} r={2.6} fill="none" stroke="#2d55a0" />)}
        <text x={M.l + 6} y={M.t + 14} fontSize={10} fill="#555">Titik mengikuti garis → mendekati normal</text>
      </Frame>
    );
  }
  const all = c.groups.flatMap((g) => [g.lo, g.hi, ...g.out]);
  const lo = Math.min(...all), hi = Math.max(...all);
  const pad = (hi - lo) * 0.05 || 1;
  const sy = (y: number) => M.t + ih - ((y - (lo - pad)) / (hi - lo + 2 * pad)) * ih;
  const slot = iw / c.groups.length;
  const sx = (i: number) => M.l + slot * (i + 0.5);
  return (
    <Frame title={c.title} xlab="" ylab={c.varLabel} xt={[]} yt={ticks(lo - pad, hi + pad)} sx={sx} sy={sy}>
      {c.groups.map((g, i) => {
        const x = sx(i), w = Math.min(70, slot * 0.45);
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={sy(g.lo)} y2={sy(g.q1)} stroke="#111" /><line x1={x} x2={x} y1={sy(g.q3)} y2={sy(g.hi)} stroke="#111" />
            <line x1={x - w / 4} x2={x + w / 4} y1={sy(g.lo)} y2={sy(g.lo)} stroke="#111" /><line x1={x - w / 4} x2={x + w / 4} y1={sy(g.hi)} y2={sy(g.hi)} stroke="#111" />
            <rect x={x - w / 2} y={sy(g.q3)} width={w} height={Math.max(1, sy(g.q1) - sy(g.q3))} fill="#9db6dd" stroke="#111" />
            <line x1={x - w / 2} x2={x + w / 2} y1={sy(g.med)} y2={sy(g.med)} stroke="#111" strokeWidth={2.5} />
            {g.out.map((o, k) => <circle key={k} cx={x} cy={sy(o)} r={2.5} fill="none" stroke="#111" />)}
            <text x={x} y={M.t + ih + 15} textAnchor="middle">{g.label}</text>
          </g>
        );
      })}
    </Frame>
  );
}
