"use client";

import { ArrowUp, AudioLines, CornerDownRight, FileText, Mic, RotateCcw, Square, TextQuote, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { command, showError } from "@/client/actions";
import type { Message } from "@/client/api";
import { activityText, askJarvis, useChat } from "@/client/chat";
import { useFormat, useT } from "@/client/i18n";
import { go, useJarvis } from "@/client/store";
import { readAloud, voice } from "@/client/voice";
import { toSpeech } from "@/lib/content";
import type { Citation } from "@/lib/types";
import { Prose } from "@/components/prose/Prose";
import { Orb, OrbStill } from "@/components/core/Orb";
import { cx, IconButton, LinkButton, Problem, SkeletonLines } from "@/components/ui";

/** Opens a cited page: in the reader on screen when it shows that document, otherwise in a new view. */
export function openSource(page: number, documentId?: string) {
  const { context, requestPage } = useJarvis.getState();
  const id = documentId ?? context.documentId;
  if (!id) return;
  if (id === context.documentId && location.pathname === `/documents/${id}`) requestPage(page);
  else go(`/documents/${id}?page=${page}`);
}

/** The line where the owner writes to JARVIS. Enter sends, Shift+Enter starts a new line. */
export function Composer({ large, autoFocus, onSend }: { large?: boolean; autoFocus?: boolean; onSend?: (text: string) => void }) {
  const tr = useT();
  const [text, setText] = useState("");
  const status = useChat((s) => s.status);
  const stop = useChat((s) => s.stop);
  const box = useRef<HTMLTextAreaElement>(null);
  const busy = status === "waiting" || status === "writing";
  const send = () => {
    const value = text.trim();
    if (!value) return;
    setText("");
    if (box.current) box.current.style.height = "";
    if (onSend) onSend(value);
    else void command(value).catch(showError);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className={cx("glass glass-clear flex items-end gap-1 rounded-[1.6rem] p-1.5 transition-shadow focus-within:shadow-[inset_0_0_0_1.5px_var(--gold-fill),0_24px_50px_-28px_var(--shade)]")}
    >
      <textarea
        ref={box}
        rows={1}
        autoFocus={autoFocus}
        value={text}
        maxLength={12_000}
        aria-label={tr("Tulis untuk JARVIS", "Write to JARVIS")}
        placeholder={large ? tr("Tanya atau beri perintah", "Ask or give a command") : tr("Tulis untuk JARVIS", "Write to JARVIS")}
        onChange={(e) => {
          setText(e.target.value);
          e.target.style.height = "auto";
          e.target.style.height = `${Math.min(e.target.scrollHeight, 220)}px`;
        }}
        onKeyDown={onKeyDown}
        className={cx("max-h-56 min-w-0 flex-1 resize-none bg-transparent px-4 leading-normal placeholder:text-faint focus:outline-none", large ? "min-h-13 py-3.5 text-[1.0625rem]" : "min-h-11 py-2.5 text-base")}
      />
      <IconButton icon={Mic} label={tr("Bicara", "Speak")} onClick={() => voice.open()} className={cx("rounded-full", large && "my-1")} />
      {busy ? (
        <button type="button" onClick={stop} aria-label={tr("Hentikan jawaban", "Stop the answer")} className={cx("grid size-11 shrink-0 place-items-center rounded-full bg-strong text-on-strong", large && "my-1")}>
          <Square className="size-3.5 fill-current" aria-hidden />
        </button>
      ) : (
        <button type="submit" disabled={!text.trim()} aria-label={tr("Kirim", "Send")} className={cx("grid size-11 shrink-0 place-items-center rounded-full bg-strong text-on-strong transition-opacity disabled:opacity-35", large && "my-1")}>
          <ArrowUp className="size-5" strokeWidth={2} aria-hidden />
        </button>
      )}
    </form>
  );
}

/** What JARVIS is looking at, so “bagian ini” is never a guess for either side. */
export function ContextChips() {
  const tr = useT();
  const format = useFormat();
  const context = useJarvis((s) => s.context);
  const clear = useJarvis((s) => s.clearContext);
  if (!context.documentId && !context.artifactId) return null;
  const chip = "flex min-h-8 min-w-0 max-w-full items-center gap-1.5 rounded-xl bg-hover px-2.5 text-[0.8438rem] text-soft";
  return (
    <div className="flex flex-wrap gap-1.5" aria-label={tr("Yang sedang dilihat JARVIS", "What JARVIS is looking at")}>
      <span className={chip}>
        <FileText className="size-3.5 shrink-0 text-gold" aria-hidden />
        <span className="truncate">{context.artifactTitle ?? context.documentTitle}</span>
        {!context.artifactId && context.page && <span className="num shrink-0">{format.page("page", context.page)}</span>}
        {context.sectionTitle && <span className="truncate">· {context.sectionTitle}</span>}
      </span>
      {context.selection && (
        <span className={cx(chip, "bg-gold-wash text-gold")}>
          <TextQuote className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{context.selection.slice(0, 80)}</span>
          <button type="button" aria-label={tr("Lepas teks terpilih", "Release the selected text")} onClick={() => clear(["selection"])} className="-mr-1 grid size-7 shrink-0 place-items-center rounded-lg hover:bg-gold-wash">
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      )}
    </div>
  );
}

function Sources({ citations }: { citations: Citation[] }) {
  const tr = useT();
  const format = useFormat();
  if (!citations.length) return null;
  return (
    <ol className="mt-4 space-y-1 border-t border-line pt-3" aria-label={tr("Sumber", "Sources")}>
      {citations.map((c, i) => (
        <li key={i}>
          <button type="button" onClick={() => openSource(c.page, c.documentId)} className="flex w-full items-baseline gap-2 rounded-lg px-1.5 py-1 text-left text-[0.8438rem] text-soft transition-colors hover:bg-hover hover:text-ink pointer-coarse:py-2">
            <span className="num w-4 shrink-0 font-[600] text-gold">{i + 1}</span>
            <span className="min-w-0">
              <span className="text-ink">{c.title}</span>, {format.page(c.unit, c.page)}
              <span className="line-clamp-1 text-faint">“{c.quote}”</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Bubble({ message, last }: { message: Message; last: boolean }) {
  const tr = useT();
  const figures = useChat((s) => s.figures);
  const busy = useChat((s) => s.status !== "idle");
  const retry = useChat((s) => s.retry);
  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end gap-1">
        {message.context?.selection && <p className="line-clamp-2 max-w-[85%] text-[0.8438rem] text-faint italic">“{message.context.selection}”</p>}
        <p className="max-w-[85%] rounded-[1.25rem] rounded-br-md bg-gold-wash px-4 py-2.5 whitespace-pre-wrap">{message.content}</p>
      </div>
    );
  }
  return (
    <article className="group" aria-label="JARVIS">
      <Prose chat text={message.content} figures={figures} citations={message.citations} documentId={message.context?.documentId} onPage={openSource} />
      <Sources citations={message.citations} />
      <div className="mt-1.5 -ml-2 flex items-center">
        <IconButton size={36} icon={Volume2} label={tr("Bacakan jawaban", "Read the answer aloud")} onClick={() => void readAloud(toSpeech(message.content), "JARVIS")} />
        {last && !busy && <IconButton size={36} icon={RotateCcw} label={tr("Jawab ulang", "Answer again")} onClick={() => void retry()} />}
      </div>
      {last && !busy && message.suggestions.length > 0 && (
        <ul className="mt-2 space-y-1">
          {message.suggestions.map((s) => (
            <li key={s}>
              <button type="button" onClick={() => askJarvis(s)} className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2 text-left text-soft transition-colors hover:bg-hover hover:text-ink pointer-coarse:min-h-11">
                <CornerDownRight className="size-4 shrink-0 text-gold" strokeWidth={1.6} aria-hidden />
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** The conversation itself. It follows the newest words unless the owner has scrolled up to read. */
export function Conversation({ empty, className }: { empty: ReactNode; className?: string }) {
  const tr = useT();
  const { messages, live, status, activity, error, figures, retry } = useChat();
  const scroller = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    const el = scroller.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [messages, live, status, error]);
  if (status === "loading") {
    return (
      <div className={className}>
        <SkeletonLines count={5} />
      </div>
    );
  }
  if (!messages.length && !error) return <div className={cx("flex flex-col", className)}>{empty}</div>;
  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
      }}
      className={cx("overflow-y-auto overscroll-contain", className)}
    >
      <div className="space-y-6" aria-live="polite" aria-busy={status !== "idle"}>
        {messages.map((m, i) => (
          <Bubble key={m.id} message={m} last={i === messages.length - 1} />
        ))}
        {status === "waiting" && (
          <p className="flex items-center gap-3 text-soft">
            <Orb phase="processing" className="w-9" />
            {activity ? activityText(activity) : tr("JARVIS sedang berpikir", "JARVIS is thinking")}
          </p>
        )}
        {status === "writing" && (
          <article aria-label="JARVIS">
            <Prose chat live text={live} figures={figures} onPage={openSource} />
            {activity && <p className="mt-2 animate-pulse text-[0.875rem] text-soft">{activityText(activity)}</p>}
          </article>
        )}
        {error && (
          <div className="space-y-3">
            <Problem message={error.message} onRetry={() => void retry()} />
            {(error.code === "needs_ai_key" || error.code === "bad_ai_key") && (
              <LinkButton size="sm" variant="gold" href="/settings#ai">
                {tr("Buka pengaturan AI", "Open AI settings")}
              </LinkButton>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Starting points that fit what is open. */
export function Openers({ compact }: { compact?: boolean }) {
  const tr = useT();
  const context = useJarvis((s) => s.context);
  const aiReady = useJarvis((s) => s.aiReady);
  const openers = context.selection
    ? [tr("Jelaskan bagian ini", "Explain this part"), tr("Sederhanakan bagian ini", "Simplify this part"), tr("Beri contoh penerapannya", "Give an example of its use")]
    : context.documentId || context.artifactId
      ? [tr("Apa gagasan utama dokumen ini?", "What is the main idea of this document?"), tr("Bagian mana yang paling sulit dan mengapa?", "Which part is hardest, and why?"), tr("Uji pemahaman saya dengan tiga pertanyaan", "Test me with three questions")]
      : [tr("Apa saja yang ada di pustaka saya?", "What is in my library?"), tr("Hubungkan gagasan dari dua dokumen saya", "Connect ideas from two of my documents"), tr("Susun rencana belajar untuk minggu ini", "Plan my studying for this week")];
  return (
    <div className={cx("flex flex-1 flex-col items-center justify-center text-center", compact ? "py-6" : "py-10")}>
      <OrbStill className={compact ? "w-20" : "w-28"} />
      <p className={cx("display mt-4", compact ? "text-xl" : "text-[1.75rem]")}>{aiReady ? tr("Ada yang bisa saya bantu?", "How can I help?") : tr("Saya belum terhubung dengan AI", "I am not connected to an AI yet")}</p>
      {!aiReady && (
        <div className="mt-2 max-w-md">
          <p className="text-soft">{tr("Percakapan memerlukan kunci AI; Gemini gratis. Membaca dokumen dan mencari di pustaka tetap bisa.", "Conversations need an AI key; Gemini is free. Reading documents and searching the library work without it.")}</p>
          <LinkButton variant="gold" href="/settings#ai" className="mt-4">
            {tr("Hubungkan AI gratis", "Connect free AI")}
          </LinkButton>
        </div>
      )}
      <ul className="mt-5 flex w-full max-w-md flex-col gap-1.5" hidden={!aiReady}>
        {openers.map((o) => (
          <li key={o}>
            <button type="button" onClick={() => askJarvis(o)} className="min-h-11 w-full rounded-2xl bg-hover px-4 py-2.5 text-soft transition-colors hover:bg-gold-wash hover:text-ink">
              {o}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const VoiceHint = () => {
  const tr = useT();
  return (
    <button type="button" onClick={() => voice.open()} className="inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-soft hover:bg-hover hover:text-ink">
      <AudioLines className="size-4 text-gold" aria-hidden />
      {tr("Mode suara", "Voice mode")}
    </button>
  );
};
