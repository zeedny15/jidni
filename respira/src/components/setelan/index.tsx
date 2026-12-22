"use client";
import { useEffect, useRef, useState } from "react";
import { Download, LogOut, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented, Slider, Switch } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { emptyLearner, pickLearner, resolveQuality, useHydrated, useStore, type Learner, type Quality, type Theme } from "@/lib/store";
import { mergeLearner, supa, SYNC_ON, pullState, pushState } from "@/lib/sync";

const Sec = ({ t, d, children }: { t: string; d: string; children: React.ReactNode }) => <section className="grid gap-x-12 gap-y-4 border-t border-line py-8 md:grid-cols-[260px_minmax(0,1fr)]"><div><h2 className="text-lg">{t}</h2><p className="mt-1 text-sm text-ink-2">{d}</p></div><div className="max-w-xl space-y-5">{children}</div></section>;
const Q = { low: "rendah", medium: "sedang", high: "tinggi" };
function Graphics() {
  const { quality, motion, set } = useStore(), [info, setInfo] = useState<{ gl: string; gpu: string } | null>(null);
  useEffect(() => {
    let gl = "tidak tersedia";
    try { const c = document.createElement("canvas").getContext("webgl2"); if (c) { const e = c.getExtension("WEBGL_debug_renderer_info"); gl = e ? String(c.getParameter(e.UNMASKED_RENDERER_WEBGL)) : "WebGL 2 aktif"; c.getExtension("WEBGL_lose_context")?.loseContext(); } } catch { /* tetap "tidak tersedia" */ }
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
    (gpu ? gpu.requestAdapter().then((a) => (a ? "didukung peramban ini" : "tidak ada adaptor"), () => "tidak ada adaptor") : Promise.resolve("tidak didukung")).then((g) => setInfo({ gl, gpu: g }));
  }, []);
  return <Sec t="Grafis dan gerak" d="Turunkan kualitas bila model 3D terasa berat.">
    <div><p className="mb-2 text-[13px] text-ink-2">Kualitas 3D</p><Segmented wrap label="Kualitas 3D" value={quality} onChange={(v) => set({ quality: v as Quality })} options={[{ value: "auto", label: "Otomatis" }, { value: "low", label: "Rendah" }, { value: "medium", label: "Sedang" }, { value: "high", label: "Tinggi" }]} /><p className="mt-2 text-xs text-ink-3">Saat ini memakai kualitas {Q[resolveQuality(quality)]}. Kualitas tinggi menambah oklusi ambien dan resolusi.</p></div>
    <Switch label="Kurangi gerakan" desc="Mematikan transisi antarmuka dan perpindahan kamera halus. Animasi simulasi tetap berjalan." checked={motion === "reduce"} onChange={(v) => set({ motion: v ? "reduce" : "full" })} />
    <dl className="space-y-1 text-[13px]" aria-live="polite">{info ? <><div className="flex gap-2"><dt className="shrink-0 text-ink-3">WebGL 2</dt><dd className="break-words text-ink-2">{info.gl}</dd></div><div className="flex gap-2"><dt className="shrink-0 text-ink-3">WebGPU</dt><dd className="text-ink-2">{info.gpu}. Respi Jidni merender dengan WebGL 2 karena shader jaringannya ditulis untuk WebGL.</dd></div></> : <Skeleton className="h-10" />}</dl>
  </Sec>;
}
function valid(x: unknown): x is Partial<Learner> {
  if (!x || typeof x !== "object") return false; const o = x as Record<string, unknown>, obj = (v: unknown) => v === undefined || (typeof v === "object" && v !== null && !Array.isArray(v)), arr = (v: unknown) => v === undefined || Array.isArray(v);
  return (o.name === undefined || typeof o.name === "string") && obj(o.done) && obj(o.visits) && obj(o.structures) && obj(o.annots) && arr(o.bookmarks) && arr(o.history) && arr(o.sims) && arr(o.practice) && Object.values((o.done ?? {}) as object).every((v) => typeof v === "number") && [...((o.bookmarks ?? []) as { href?: unknown }[]), ...((o.history ?? []) as { href?: unknown }[]), ...((o.sims ?? []) as { href?: unknown }[])].every((m) => typeof m?.href === "string" && /^\/(?!\/)/.test(m.href));
}
function Data() {
  const { load, reset } = useStore(), file = useRef<HTMLInputElement>(null), [msg, setMsg] = useState<[string, boolean] | null>(null), [ask, setAsk] = useState(false);
  const save = () => { const b = new Blob([JSON.stringify({ app: "respira", version: 1, data: pickLearner(useStore.getState()) }, null, 1)], { type: "application/json" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `respira-progres-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); setMsg(["Berkas cadangan diunduh.", true]); };
  const open = async (f?: File) => { if (!f) return; try { const j = JSON.parse(await f.text()); if (j.app !== "respira" || !valid(j.data)) throw 0; load(mergeLearner(pickLearner(useStore.getState()), { ...emptyLearner(), ...j.data })); setMsg(["Cadangan digabung dengan progres di peramban ini.", true]); } catch { setMsg(["Berkas ini bukan cadangan Respi Jidni yang sah. Tidak ada yang diubah.", false]); } };
  return <Sec t="Data belajar" d="Progres, markah, dan anotasi tersimpan di peramban ini.">
    <div className="flex flex-wrap gap-2"><Button onClick={save}><Download />Unduh cadangan</Button><Button onClick={() => file.current?.click()}><Upload />Pulihkan cadangan</Button><input ref={file} type="file" accept="application/json,.json" aria-label="Berkas cadangan" className="sr-only" tabIndex={-1} onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />
      <Dialog open={ask} onOpenChange={setAsk} title="Hapus semua data belajar?" desc="Progres, markah, riwayat, dan anotasi di peramban ini akan dihapus. Unduh cadangan dulu bila masih diperlukan." trigger={<Button variant="danger"><RotateCcw />Hapus data</Button>}><div className="flex justify-end gap-2 pt-3"><Button onClick={() => setAsk(false)}>Batal</Button><Button variant="danger" onClick={() => { reset(); setAsk(false); setMsg(["Data belajar dihapus.", true]); }}>Hapus data</Button></div></Dialog></div>
    {msg && <p role="status" className={msg[1] ? "text-sm text-good" : "text-sm text-bad"}>{msg[0]}</p>}
  </Sec>;
}
function Sync() {
  const [mail, setMail] = useState(""), [me, setMe] = useState<string | null>(null), [st, setSt] = useState<[string, boolean] | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { let un = () => {}; supa().then((c) => { const r = c.auth.onAuthStateChange((_, s) => setMe(s?.user.email ?? null)); un = () => r.data.subscription.unsubscribe(); }).catch(() => setSt(["Layanan sinkronisasi tidak dapat dihubungi.", false])); return () => un(); }, []);
  const run = async (f: () => Promise<string>) => { setBusy(true); try { setSt([await f(), true]); } catch (e) { setSt([`Gagal: ${(e as Error).message}`, false]); } setBusy(false); };
  return <Sec t="Sinkronisasi" d="Masuk untuk membawa progres ke perangkat lain.">
    {me ? <div className="space-y-3"><p className="text-sm">Masuk sebagai {me}</p><div className="flex gap-2"><Button disabled={busy} onClick={() => run(async () => { await pullState(); await pushState(); return "Progres sudah sama dengan server."; })}>Sinkronkan sekarang</Button><Button variant="ghost" disabled={busy} onClick={() => run(async () => { await (await supa()).auth.signOut(); return "Anda sudah keluar. Data tetap ada di peramban ini."; })}><LogOut />Keluar</Button></div></div>
      : <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { const { error } = await (await supa()).auth.signInWithOtp({ email: mail, options: { emailRedirectTo: location.href.split("#")[0] } }); if (error) throw error; return "Tautan masuk sudah dikirim. Periksa email Anda."; }); }}><input type="email" required value={mail} onChange={(e) => setMail(e.target.value)} aria-label="Alamat email" placeholder="nama@kampus.ac.id" autoComplete="email" className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 text-sm" /><Button type="submit" variant="primary" disabled={busy}>Kirim tautan masuk</Button></form>}
    {st && <p role="status" className={st[1] ? "text-sm text-good" : "text-sm text-bad"}>{st[0]}</p>}
  </Sec>;
}
export function Settings() {
  const hyd = useHydrated(), { name, theme, volume, set } = useStore();
  return <div className="mx-auto max-w-[1000px] px-4 pb-16 pt-8 sm:px-6"><h1 className="mb-8 text-4xl">Pengaturan</h1>{!hyd ? <Skeleton className="h-96" /> : <>
    <Sec t="Tampilan" d="Berlaku di seluruh halaman."><label className="block"><span className="mb-1.5 block text-[13px] text-ink-2">Nama panggilan (opsional)</span><input value={name} maxLength={40} onChange={(e) => set({ name: e.target.value })} className="h-10 w-full max-w-sm rounded-xl border border-line bg-panel px-3 text-sm" /></label><div><p className="mb-2 text-[13px] text-ink-2">Tema</p><Segmented label="Tema" value={theme} onChange={(v) => set({ theme: v as Theme })} options={[{ value: "dark", label: "Gelap" }, { value: "light", label: "Terang" }]} /></div></Sec>
    <Graphics /><Sec t="Audio" d="Pakai headphone untuk mendengar suara bernada rendah."><Slider label="Volume suara paru" value={volume * 100} min={0} max={100} unit="%" onChange={(v) => set({ volume: v / 100 })} /></Sec>
    {SYNC_ON && <Sync />}<Data />
  </>}</div>;
}
