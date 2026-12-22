"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { ArrowRight, Bone, BookOpen } from "lucide-react";
import { Rig } from "@/components/three/rig";
import { Stage } from "@/components/three/stage";
import { Thorax } from "@/components/three/thorax";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/controls";
import { useWide } from "@/lib/hooks";
import { useHydrated, useStore } from "@/lib/store";
import { fmt } from "@/lib/utils";

function Lungs({ rr, tv }: { rr: number; tv: number }) {
  const ph = useRef(0), v = useRef(0), f = useRef(0);
  useFrame((_, dt) => {
    const T = 60 / rr, Ti = T * 0.38; ph.current = (ph.current + Math.min(dt, 0.05)) % T; const t = ph.current, A = tv / 1000, o = v.current;
    v.current = t < Ti ? (A * (1 - Math.cos((Math.PI * t) / Ti))) / 2 : A * Math.exp(-(t - Ti) / Math.max(0.35, (T - Ti) / 4));
    f.current += ((v.current - o) / Math.max(dt, 0.001) - f.current) * 0.3;
  });
  return <Thorax inflate={() => v.current * 0.72} flow={() => f.current} lung={0.62} vessels ribs={0.16} />;
}
export function Hero({ next }: { next?: { href: string; label: string } }) {
  const [rr, setRr] = useState(12), [tv, setTv] = useState(500), wide = useWide(), hyd = useHydrated(), name = useStore((s) => s.name), any = useStore((s) => Object.keys(s.done).length > 0);
  return (
    <section aria-labelledby="judul" className="relative overflow-hidden border-b border-line">
      <div className="relative h-[52dvh] min-h-[340px] lg:absolute lg:inset-0 lg:h-full"><Stage label="Paru yang bernapas, dapat diputar" loadingText="Memuat anatomi…" camera={{ position: [0, 0.5, 9] }}><Lungs rr={rr} tv={tv} /><Rig view={{ az: -16, el: 5, dist: wide ? 10.6 : 8.8, at: [0, wide ? -0.15 : -0.05, 0] }} k={wide ? 1 : 0} shift={wide ? [270, 0] : [0, 0]} min={5} max={14} /></Stage></div>
      <div className="pointer-events-none relative mx-auto grid max-w-[1400px] gap-8 px-5 pb-8 pt-6 lg:min-h-[min(76dvh,700px)] lg:content-center lg:px-10 lg:py-14">
        <div className="pointer-events-auto max-w-[520px]">
          {hyd && name && <p className="mb-3 text-ink-2">Selamat datang kembali, {name}.</p>}
          <h1 id="judul" className="text-[clamp(2.1rem,4.4vw,3.5rem)] leading-[1.06]">Pelajari paru dengan menggerakkannya</h1>
          <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-ink-2">Delapan laboratorium menghubungkan anatomi, fisiologi, suara, citra, jaringan, dan obat dalam satu sistem pernapasan yang bisa Anda ubah sendiri.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {hyd && any && next ? <Button asChild variant="primary" size="lg"><Link href={next.href}>Lanjut: {next.label}<ArrowRight /></Link></Button> : <Button asChild variant="primary" size="lg"><Link href="/anatomi"><Bone />Mulai dari anatomi 3D</Link></Button>}
            <Button asChild variant="glass" size="lg"><Link href="/pustaka"><BookOpen />Buka pustaka</Link></Button>
          </div>
        </div>
        <div className="glass pointer-events-auto w-full max-w-[400px] rounded-2xl p-4">
          <p className="mb-3 text-[13px] text-ink-2">Ubah pola napas model di layar</p>
          <div className="grid grid-cols-2 gap-x-5"><Slider label="Laju napas" value={rr} min={6} max={30} unit="/mnt" onChange={setRr} /><Slider label="Volume tidal" value={tv} min={200} max={1000} step={10} unit="mL" onChange={setTv} /></div>
          <p className="mt-2 border-t border-line pt-2 text-[13px] text-ink-2">Ventilasi alveolar <span className="num font-semibold text-ink">{fmt((rr * (tv - 150)) / 1000, 1)} L/menit</span> dengan ruang rugi 150 mL</p>
        </div>
      </div>
    </section>
  );
}
