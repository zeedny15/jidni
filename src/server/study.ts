import { createEmptyCard, fsrs, Rating, type Card, type Grade } from "ts-fsrs";
import type { FsrsState } from "@/lib/types";

/** Spaced repetition with the FSRS algorithm. Cards are stored as plain JSON. */
const scheduler = fsrs({ enable_fuzz: true });

const pack = (card: Card): FsrsState => JSON.parse(JSON.stringify(card)) as FsrsState;
const unpack = (state: FsrsState): Card =>
  ({ ...state, due: new Date(state.due), last_review: state.last_review ? new Date(state.last_review) : undefined }) as unknown as Card;

export const newCardState = (now = new Date()): FsrsState => pack(createEmptyCard(now));

export const GRADES = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy } as const;
export type GradeNumber = keyof typeof GRADES;

export function review(state: FsrsState, grade: GradeNumber, now = new Date()): FsrsState {
  return pack(scheduler.next(unpack(state), now, GRADES[grade] as Grade).card);
}

/** When the card would come back for each answer, shown on the buttons. */
export function previewDue(state: FsrsState, now = new Date()): Record<GradeNumber, string> {
  const outcomes = scheduler.repeat(unpack(state), now);
  return {
    1: outcomes[Rating.Again].card.due.toISOString(),
    2: outcomes[Rating.Hard].card.due.toISOString(),
    3: outcomes[Rating.Good].card.due.toISOString(),
    4: outcomes[Rating.Easy].card.due.toISOString(),
  };
}
