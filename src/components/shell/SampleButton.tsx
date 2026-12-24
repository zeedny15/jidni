"use client";

import { Wind } from "lucide-react";
import { useState } from "react";
import { openSample } from "@/client/actions";
import { useT } from "@/client/i18n";
import { Button } from "@/components/ui";

export function SampleButton() {
  const tr = useT();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      icon={Wind}
      busy={busy}
      onClick={() => {
        setBusy(true);
        void openSample().finally(() => setBusy(false));
      }}
    >
      {tr("Coba contoh: Sistem Pernapasan", "Try the example: Respiratory System")}
    </Button>
  );
}
