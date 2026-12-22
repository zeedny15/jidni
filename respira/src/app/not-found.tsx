import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() { return <div className="mx-auto grid min-h-[60dvh] max-w-xl content-center px-5"><h1 className="text-3xl">Halaman tidak ditemukan</h1><p className="mt-3 text-ink-2">Tautan ini salah atau halamannya sudah dipindahkan. Gunakan pencarian di atas, atau kembali ke dasbor.</p><Button asChild variant="primary" className="mt-6 w-fit"><Link href="/">Ke dasbor</Link></Button></div>; }
