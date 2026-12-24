"use client";

import { AnimatePresence, motion } from "motion/react";
import { Maximize2, SquarePen, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useChat } from "@/client/chat";
import { useT } from "@/client/i18n";
import { go, useJarvis } from "@/client/store";
import { IconButton, LIQUID } from "@/components/ui";
import { Composer, ContextChips, Conversation, Openers } from "./Chat";

/** The assistant beside an open document or module. */
export function ChatDock() {
  const tr = useT();
  const path = usePathname();
  const open = useJarvis((s) => s.chatOpen);
  const setOpen = useJarvis((s) => s.setChatOpen);
  const reset = useChat((s) => s.reset);
  const conversationId = useChat((s) => s.conversationId);
  const beside = /^\/(documents|studio)\/./.test(path) && path !== "/studio/review";
  useEffect(() => {
    if (!beside) setOpen(false);
  }, [beside, setOpen]);
  return (
    <AnimatePresence>
      {open && beside && (
        <motion.aside
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 30, transition: { duration: 0.15 } }}
          transition={LIQUID}
          aria-label={tr("Percakapan dengan JARVIS", "Conversation with JARVIS")}
          className="glass glass-raised no-print fixed inset-x-0 top-[max(3.5rem,env(safe-area-inset-top))] bottom-0 z-40 flex flex-col rounded-b-none lg:inset-x-auto lg:top-4 lg:right-4 lg:bottom-4 lg:w-[25rem] lg:rounded-b-panel"
        >
          <header className="flex items-center gap-1 py-2 pr-2 pl-5">
            <h2 className="title flex-1">JARVIS</h2>
            <IconButton icon={SquarePen} label={tr("Percakapan baru", "New conversation")} onClick={reset} />
            <IconButton icon={Maximize2} label={tr("Buka penuh", "Open in full")} onClick={() => go(conversationId ? `/assistant/${conversationId}` : "/assistant")} />
            <IconButton icon={X} label={tr("Tutup", "Close")} onClick={() => setOpen(false)} />
          </header>
          <Conversation empty={<Openers compact />} className="min-h-0 flex-1 overflow-y-auto px-5 pb-4" />
          <div className="space-y-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <ContextChips />
            <Composer />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
