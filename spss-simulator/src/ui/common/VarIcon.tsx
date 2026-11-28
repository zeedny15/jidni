import type { Measure, VarType } from '../../data/types';

/** Ikon Measure seperti SPSS: penggaris (Scale), batang bertingkat (Ordinal), tiga lingkaran (Nominal). */
export function MeasureIcon({ m, t }: { m: Measure; t?: VarType }) {
  if (t === 'string') return (
    <svg style={{ flexShrink: 0 }} width="16" height="14" viewBox="0 0 16 14" aria-label="String"><rect x="1" y="2" width="14" height="10" rx="1" fill="#fff" stroke="#8a6d1d" /><text x="8" y="10" fontSize="8" textAnchor="middle" fill="#8a6d1d" fontWeight="700">a</text></svg>
  );
  if (m === 'scale') return (
    <svg style={{ flexShrink: 0 }} width="16" height="14" viewBox="0 0 16 14" aria-label="Scale"><rect x="1" y="4" width="14" height="6" fill="#fef3c7" stroke="#b7791f" /><path d="M4 4v3M7 4v2M10 4v3M13 4v2" stroke="#b7791f" /></svg>
  );
  if (m === 'ordinal') return (
    <svg style={{ flexShrink: 0 }} width="16" height="14" viewBox="0 0 16 14" aria-label="Ordinal"><rect x="2" y="8" width="3" height="5" fill="#3b82f6" /><rect x="6.5" y="5" width="3" height="8" fill="#ef4444" /><rect x="11" y="2" width="3" height="11" fill="#22c55e" /></svg>
  );
  return (
    <svg style={{ flexShrink: 0 }} width="16" height="14" viewBox="0 0 16 14" aria-label="Nominal"><circle cx="4" cy="9" r="2.6" fill="#3b82f6" /><circle cx="12" cy="9" r="2.6" fill="#22c55e" /><circle cx="8" cy="4" r="2.6" fill="#ef4444" /></svg>
  );
}
