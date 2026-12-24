"use client";

import { RotateCcw } from "lucide-react";
import { useT } from "@/client/i18n";
import { Button, LinkButton } from "@/components/ui";

export default function Failed({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const tr = useT();
  return (
    <div role="alert" className="glass mx-auto mt-[12vh] max-w-lg p-8 text-center">
      <h1 className="display text-[1.75rem]">{tr("Halaman ini terhenti", "This page stopped")}</h1>
      <p className="mt-2 text-soft">{tr("Data Anda aman. Muat ulang bagian ini, atau kembali ke Pusat Kendali.", "Your data is safe. Load this part again, or go back to the Command Center.")}</p>
      {error.digest && <p className="num mt-2 text-[0.8438rem] text-faint">{tr("Kode", "Code")} {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="strong" icon={RotateCcw} onClick={reset}>
          {tr("Muat ulang", "Try again")}
        </Button>
        <LinkButton href="/">{tr("Pusat Kendali", "Command Center")}</LinkButton>
      </div>
    </div>
  );
}
