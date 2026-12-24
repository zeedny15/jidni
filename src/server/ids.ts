import { randomInt } from "node:crypto";

const ALPHABET = "0123456789abcdefghijkmnpqrstuvwxyz";

/** Short, URL-safe identifiers such as "doc_3k9f2m7qpa". */
export function newId(prefix: string, length = 12): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}_${out}`;
}
