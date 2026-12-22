import Link from "next/link";
import { Fragment } from "react";

const RX = /(\*\*[^*]+\*\*|\*[^*]+\*|\[\[[^\]]+\]\])/g;
/** Markup mini untuk isi materi: **tebal**, *miring*, [[/path|label]]. */
export function Rich({ children }: { children: string }) {
  return (
    <>
      {children.split(RX).map((s, i) => {
        if (s.startsWith("**")) return <strong key={i}>{s.slice(2, -2)}</strong>;
        if (s.startsWith("[[")) {
          const [h, l] = s.slice(2, -2).split("|");
          return <Link key={i} href={h} className="text-accent underline decoration-accent/40 underline-offset-[3px] hover:decoration-accent">{l ?? h}</Link>;
        }
        if (s.startsWith("*") && s.length > 2) return <em key={i}>{s.slice(1, -1)}</em>;
        return <Fragment key={i}>{s}</Fragment>;
      })}
    </>
  );
}
