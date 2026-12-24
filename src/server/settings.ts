import { eq } from "drizzle-orm";
import { DEFAULT_MODEL, isKnownModel } from "@/lib/models";
import { OPTIONAL_STEPS, type SearchMode, type VoiceSettings, type WorkflowSettings } from "@/lib/types";
import { getDb, t } from "./db/client";
import { env } from "./env";
import { seal, unseal } from "./vault";

export interface OwnerSettings {
  name: string;
  password: string;
}

interface SettingMap {
  owner: OwnerSettings;
  model: string;
  workflow: WorkflowSettings;
  voice: VoiceSettings;
  search: SearchMode;
  sessionEpoch: number;
}

const DEFAULTS: Omit<SettingMap, "owner"> = {
  model: DEFAULT_MODEL,
  workflow: {
    mode: "auto",
    steps: [...OPTIONAL_STEPS],
    language: "id",
    cardCount: 20,
    quizCount: 10,
  },
  voice: {
    recognition: "browser",
    synthesis: "browser",
    locale: "id-ID",
    rate: 1,
    browserVoice: "",
    handsFree: true,
  },
  search: "local",
  sessionEpoch: 1,
};

export async function readSetting<K extends keyof SettingMap>(key: K): Promise<SettingMap[K] | undefined> {
  const db = await getDb();
  const [row] = await db.select().from(t.settings).where(eq(t.settings.key, key));
  return row?.value as SettingMap[K] | undefined;
}

export async function getSetting<K extends keyof typeof DEFAULTS>(key: K): Promise<SettingMap[K]> {
  const value = await readSetting(key);
  const fallback = DEFAULTS[key] as SettingMap[K];
  if (value === undefined) return fallback;
  if (typeof fallback === "object") return { ...fallback, ...(value as object) } as SettingMap[K];
  if (key === "model" && !isKnownModel(value as string)) return fallback;
  return value;
}

export async function putSetting<K extends keyof SettingMap>(key: K, value: SettingMap[K]): Promise<void> {
  const db = await getDb();
  await db
    .insert(t.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: t.settings.key, set: { value, updatedAt: new Date() } });
}

/* ---------- secrets ---------- */

export const SECRET_NAMES = ["anthropic", "voyage", "openai", "elevenlabs"] as const;
export type SecretName = (typeof SECRET_NAMES)[number];

const fromEnv: Record<SecretName, () => string | undefined> = {
  anthropic: () => env.anthropicKey,
  voyage: () => env.voyageKey,
  openai: () => env.openaiKey,
  elevenlabs: () => env.elevenlabsKey,
};

export interface SecretInfo {
  value: string;
  source: "environment" | "vault";
}

/** Environment variables win over keys saved in Settings. */
export async function getSecret(name: SecretName): Promise<SecretInfo | null> {
  const fixed = fromEnv[name]();
  if (fixed) return { value: fixed, source: "environment" };
  const db = await getDb();
  const [row] = await db.select().from(t.settings).where(eq(t.settings.key, `secret:${name}`));
  if (!row) return null;
  const value = await unseal(row.value as string);
  return value ? { value, source: "vault" } : null;
}

export async function putSecret(name: SecretName, value: string | null): Promise<void> {
  const db = await getDb();
  const key = `secret:${name}`;
  if (!value) {
    await db.delete(t.settings).where(eq(t.settings.key, key));
    return;
  }
  const sealed = await seal(value);
  await db
    .insert(t.settings)
    .values({ key, value: sealed })
    .onConflictDoUpdate({ target: t.settings.key, set: { value: sealed, updatedAt: new Date() } });
}

export const maskSecret = (value: string) => `••••${value.slice(-4)}`;
