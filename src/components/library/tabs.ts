/** The shelves of the library, as they appear in its address. */
export const TABS = ["documents", "summary", "module", "flashcards", "quiz", "mindmap", "notes", "conversations"] as const;
export type Tab = (typeof TABS)[number];
