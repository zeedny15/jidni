"use client";

import { useState, type KeyboardEvent } from "react";
import { useLang, useT } from "@/client/i18n";
import { cx } from "@/components/ui";

export interface Day {
  date: string;
  reviews: number;
  questions: number;
}

const HEIGHT = 112;

/** Study activity of the last 14 days: cards reviewed and questions answered, stacked per day. */
export function ActivityChart({ days }: { days: Day[] }) {
  const tr = useT();
  const locale = useLang() === "en" ? "en-GB" : "id-ID";
  const [active, setActive] = useState<number | null>(null);
  const series = [
    { key: "reviews", name: tr("Kartu diulang", "Cards reviewed"), color: "var(--chart-a)" },
    { key: "questions", name: tr("Soal dijawab", "Questions answered"), color: "var(--chart-b)" },
  ] as const;
  const highest = Math.max(...days.map((d) => d.reviews + d.questions));
  const step = [5, 10, 20, 50, 100, 200, 500, 1000].find((s) => s * 2 >= highest) ?? Math.ceil(highest / 2);
  const top = step * 2;
  const day = (date: string, long = false) => new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC", day: "numeric", month: long ? "long" : "short", ...(long ? { weekday: "long" } : {}) });
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setActive((a) => Math.min(days.length - 1, Math.max(0, (a ?? days.length) + (e.key === "ArrowRight" ? 1 : -1))));
  };
  const shown = active === null ? null : days[active]!;
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.8438rem] text-soft">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} aria-hidden />
            {s.name}
          </li>
        ))}
      </ul>
      <div
        tabIndex={0}
        role="img"
        aria-label={tr("Grafik kegiatan belajar 14 hari terakhir. Gunakan panah kiri dan kanan untuk membaca tiap hari.", "Chart of study activity in the last 14 days. Use the left and right arrows to read each day.")}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? days.length - 1)}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
        className="relative rounded-lg pl-8"
      >
        <div className="relative" style={{ height: HEIGHT }}>
          {[0, step, top].map((tick) => (
            <div key={tick} className="absolute inset-x-0 border-t border-line" style={{ bottom: (tick / top) * HEIGHT }}>
              <span className="num absolute -top-2.5 -left-8 w-6 text-right text-[0.75rem] text-faint">{tick}</span>
            </div>
          ))}
          <div className="absolute inset-0 flex">
            {days.map((d, i) => {
              const parts = series.filter((s) => d[s.key] > 0);
              return (
                <div key={d.date} onPointerEnter={() => setActive(i)} className="flex h-full flex-1 flex-col items-center justify-end">
                  <div className={cx("flex w-[62%] max-w-6 flex-col-reverse gap-0.5 transition-opacity", active !== null && active !== i && "opacity-45")}>
                    {parts.map((s, n) => (
                      <div key={s.key} style={{ background: s.color, height: Math.max(3, (d[s.key] / top) * HEIGHT - (n ? 2 : 0)) }} className={cx(n === parts.length - 1 && "rounded-t-[4px]")} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-1.5 flex justify-between text-[0.75rem] text-faint">
          <span>{day(days[0]!.date)}</span>
          <span>{tr("Hari ini", "Today")}</span>
        </div>
        {shown && active !== null && (
          <div role="status" className="glass glass-raised pointer-events-none absolute bottom-full z-10 mb-1 w-max -translate-x-1/2 rounded-xl px-3 py-2 text-[0.8438rem]" style={{ left: `clamp(5.5rem, calc(2rem + (100% - 2rem) * ${(active + 0.5) / days.length}), calc(100% - 5rem))` }}>
            <p className="mb-1 text-soft">{day(shown.date, true)}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded" style={{ background: s.color }} aria-hidden />
                <strong className="num font-[600]">{shown[s.key]}</strong>
                <span className="text-soft">{s.name}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-2 text-[0.875rem]">
        <summary className="inline-flex min-h-9 items-center text-soft hover:text-ink">{tr("Lihat sebagai tabel", "View as a table")}</summary>
        <table className="num w-full">
          <thead className="text-left text-soft">
            <tr>
              <th className="py-1 font-[540]">{tr("Hari", "Day")}</th>
              {series.map((s) => (
                <th key={s.key} className="py-1 text-right font-[540]">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date} className="border-t border-line">
                <td className="py-1">{day(d.date)}</td>
                <td className="py-1 text-right">{d.reviews}</td>
                <td className="py-1 text-right">{d.questions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
