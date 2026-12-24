"use client";

import { AnimatePresence, motion } from "motion/react";
import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useT } from "@/client/i18n";
import { useVoice, voice } from "@/client/voice";
import { Orb } from "@/components/core/Orb";
import { IconButton, LIQUID } from "@/components/ui";

/** Controls while JARVIS reads a text aloud and the owner keeps working. */
export function ReadingBar() {
  const tr = useT();
  const { reading, phase, paused, saying, active } = useVoice();
  return (
    <AnimatePresence>
      {reading && !active && (
        <motion.section
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30, transition: { duration: 0.15 } }}
          transition={LIQUID}
          aria-label={tr("Pembaca suara", "Reading aloud")}
          className="glass glass-raised no-print fixed inset-x-3 bottom-[calc(6.1rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-2xl items-center gap-1 rounded-[1.6rem] p-1.5 pr-2 lg:bottom-5"
        >
          <Orb phase={phase} className="w-12 shrink-0" />
          <div className="min-w-0 flex-1 px-1">
            <p className="truncate font-[540]">{reading.label}</p>
            <p className="truncate text-[0.8438rem] text-soft">
              <span className="num">
                {reading.index}/{reading.total}
              </span>{" "}
              {saying}
            </p>
          </div>
          <IconButton icon={SkipBack} label={tr("Sebelumnya", "Previous")} onClick={() => voice.skip(-1)} className="max-sm:hidden" />
          <IconButton icon={paused ? Play : Pause} label={paused ? tr("Lanjutkan", "Resume") : tr("Jeda", "Pause")} onClick={() => (paused ? voice.resume() : voice.pause())} />
          <IconButton icon={SkipForward} label={tr("Berikutnya", "Next")} onClick={() => voice.skip(1)} />
          <IconButton icon={X} label={tr("Berhenti bicara", "Stop speaking")} onClick={() => voice.stopSpeaking()} />
        </motion.section>
      )}
    </AnimatePresence>
  );
}
