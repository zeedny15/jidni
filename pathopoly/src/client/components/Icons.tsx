import type { SVGProps } from 'react';
import { Bone, Brain, Droplet, FlaskConical, HeartPulse, Microscope, Pill, ScanLine, Stethoscope, Syringe, ClipboardPlus, HelpCircle, Coffee, ShieldAlert, Siren, Flag, Receipt, BriefcaseMedical } from 'lucide-react';
import type { OrganIcon as OrganIconId } from '../../engine/data';
import type { Square } from '../../engine/board';

type P = SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 24, props: P) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  ...props,
});

export function Lungs({ size, ...p }: P) {
  return (
    <svg {...base(size, p)}>
      <path d="M12 3v7.5" />
      <path d="M12 10c-.8 1.2-1.8 1.8-3 2" />
      <path d="M12 10c.8 1.2 1.8 1.8 3 2" />
      <path d="M8.6 6.2C6 6.8 3.8 10.4 3.8 15c0 3.1 1.2 5 3.2 5 1.9 0 3-1.4 3-4V8.8c0-1.6-.4-2.8-1.4-2.6z" />
      <path d="M15.4 6.2c2.6.6 4.8 4.2 4.8 8.8 0 3.1-1.2 5-3.2 5-1.9 0-3-1.4-3-4V8.8c0-1.6.4-2.8 1.4-2.6z" />
    </svg>
  );
}

export function Thyroid({ size, ...p }: P) {
  return (
    <svg {...base(size, p)}>
      <path d="M10.2 12.5C10 8 8.6 4.5 6.6 4.5 4.4 4.5 3.5 8 3.8 12c.3 4.3 2.3 7.5 4.5 7.5 1.4 0 2-1.3 1.9-3" />
      <path d="M13.8 12.5c.2-4.5 1.6-8 3.6-8 2.2 0 3.1 3.5 2.8 7.5-.3 4.3-2.3 7.5-4.5 7.5-1.4 0-2-1.3-1.9-3" />
      <path d="M9.8 14.5c1.3.9 3.1.9 4.4 0" />
      <path d="M12 2.5v4" />
    </svg>
  );
}

export function Liver({ size, ...p }: P) {
  return (
    <svg {...base(size, p)}>
      <path d="M3 9.5C3 7.3 4.6 6 7 6h10.5C19.6 6 21 7.2 21 9c0 3.6-4.4 8.6-9.6 9.5C6.4 19.3 3 14.6 3 9.5z" />
      <path d="M12.5 6.2c-.5 2.6-.2 5.4 1.5 8" />
      <path d="M8 18.5v2" />
    </svg>
  );
}

export function Kidney({ size, ...p }: P) {
  return (
    <svg {...base(size, p)}>
      <path d="M9 3.5c-3 0-5 3.4-5 8.2S6 20.5 9.3 20.5c1.9 0 2.8-1.4 2.4-3.3-.4-1.6-1.9-2.4-1.9-5.3s1.5-3.8 1.9-5.3C12.1 4.8 10.8 3.5 9 3.5z" />
      <path d="M15 3.5c3 0 5 3.4 5 8.2s-2 8.8-5.3 8.8c-1.9 0-2.8-1.4-2.4-3.3" />
      <path d="M11.8 11.9h2.4" />
    </svg>
  );
}

export function OrganIcon({ id, size = 24, ...p }: { id: OrganIconId } & P) {
  const props = { size, ...p };
  switch (id) {
    case 'heart':
      return <HeartPulse {...(props as any)} />;
    case 'lungs':
      return <Lungs {...props} />;
    case 'gland':
      return <Thyroid {...props} />;
    case 'liver':
      return <Liver {...props} />;
    case 'kidney':
      return <Kidney {...props} />;
    case 'brain':
      return <Brain {...(props as any)} />;
    case 'blood':
      return <Droplet {...(props as any)} />;
    case 'bone':
      return <Bone {...(props as any)} />;
  }
}

const PAWN_ICONS = {
  stetoskop: Stethoscope,
  kapsul: Pill,
  mikroskop: Microscope,
  spuit: Syringe,
  jantung: HeartPulse,
  tabung: FlaskConical,
} as const;

export function PawnIcon({ pawn, size = 18, ...p }: { pawn: string; size?: number; className?: string; strokeWidth?: number }) {
  const I = PAWN_ICONS[pawn as keyof typeof PAWN_ICONS] ?? Stethoscope;
  return <I size={size} {...p} />;
}

/** Ikon untuk petak non-penyakit */
export function SquareIcon({ sq, size = 22, className }: { sq: Square; size?: number; className?: string }) {
  const props = { size, className };
  switch (sq.type) {
    case 'lab':
      return <Microscope {...props} />;
    case 'facility':
      return sq.name === 'Apotek' ? <BriefcaseMedical {...props} /> : <ScanLine {...props} />;
    case 'clinical':
      return <ClipboardPlus {...props} />;
    case 'chance':
      return <HelpCircle {...props} />;
    case 'fee':
      return <Receipt {...props} />;
    case 'start':
      return <Flag {...props} />;
    case 'isolation':
      return <ShieldAlert {...props} />;
    case 'rest':
      return <Coffee {...props} />;
    case 'goToIsolation':
      return <Siren {...props} />;
    default:
      return null;
  }
}
