"use client";
import { ErrorState } from "@/components/ui/misc";
export default function Err({ reset }: { error: Error; reset: () => void }) { return <div className="mx-auto max-w-xl px-5 py-16"><ErrorState title="Halaman ini gagal dimuat" text="Coba muat ulang. Bila tetap gagal, buka modul lain. Progres Anda tetap tersimpan di peramban." onRetry={reset} /></div>; }
