// Deklarasi minimal agar uji dapat memakai fs tanpa @types/node.
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
  export function writeFileSync(path: string, data: Uint8Array | string): void;
  export function mkdirSync(path: string, opts?: { recursive?: boolean }): void;
}
