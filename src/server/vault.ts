import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";

/**
 * Encryption for secrets kept in the database (API keys entered in Settings).
 * The master secret comes from JARVIS_SECRET, or from a file created on first
 * run with owner-only permissions. It is never stored next to the ciphertext.
 */
let master: Promise<Buffer> | undefined;

async function loadMaster(): Promise<Buffer> {
  if (env.secret) return Buffer.from(env.secret, "utf8");
  const file = path.join(env.dataDir, "secret.key");
  try {
    return Buffer.from(await readFile(file, "utf8"), "hex");
  } catch {
    const fresh = randomBytes(32);
    await mkdir(env.dataDir, { recursive: true });
    try {
      await writeFile(file, fresh.toString("hex"), { mode: 0o600, flag: "wx" });
      return fresh;
    } catch {
      return Buffer.from(await readFile(file, "utf8"), "hex");
    }
  }
}

export async function deriveKey(purpose: string): Promise<Buffer> {
  master ??= loadMaster();
  return Buffer.from(hkdfSync("sha256", await master, "jarvis", purpose, 32));
}

export async function seal(plain: string): Promise<string> {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await deriveKey("vault"), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Returns null when the value was sealed with a different master secret. */
export async function unseal(sealed: string): Promise<string | null> {
  try {
    const raw = Buffer.from(sealed, "base64");
    const decipher = createDecipheriv("aes-256-gcm", await deriveKey("vault"), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
