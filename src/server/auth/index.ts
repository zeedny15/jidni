import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getSetting, putSetting, readSetting } from "../settings";
import { deriveKey } from "../vault";

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export const SESSION_COOKIE = "jarvis_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 60;

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}

async function matches(password: string, stored: string): Promise<boolean> {
  const [salt = "", hash = ""] = stored.split(":");
  const expected = Buffer.from(hash, "hex");
  const actual = await scrypt(password, Buffer.from(salt, "hex"), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const getOwner = () => readSetting("owner");

/** The first visitor becomes the owner; afterwards this always refuses. */
export async function claimOwnership(name: string, password: string): Promise<boolean> {
  if (await getOwner()) return false;
  await putSetting("owner", { name, password: await hashPassword(password) });
  return true;
}

export async function verifyOwner(password: string): Promise<boolean> {
  const owner = await getOwner();
  return owner ? matches(password, owner.password) : false;
}

/** Changing the passcode raises the epoch, which signs out every other device. */
export async function changePassword(password: string): Promise<void> {
  const owner = await getOwner();
  if (!owner) return;
  await putSetting("owner", { ...owner, password: await hashPassword(password) });
  await putSetting("sessionEpoch", (await getSetting("sessionEpoch")) + 1);
}

async function sign(payload: string): Promise<string> {
  return createHmac("sha256", await deriveKey("session")).update(payload).digest("base64url");
}

export async function createSession(): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = `${await getSetting("sessionEpoch")}.${expires}`;
  return `${payload}.${await sign(payload)}`;
}

export async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [epoch, expires, signature] = token.split(".");
  if (!epoch || !expires || !signature) return false;
  const expected = Buffer.from(await sign(`${epoch}.${expires}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  if (Number(expires) * 1000 < Date.now()) return false;
  return Number(epoch) === (await getSetting("sessionEpoch"));
}

/* ---------- throttling for the passcode form ---------- */

const failures: number[] = [];
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 10;

export function throttled(): boolean {
  const since = Date.now() - WINDOW_MS;
  while (failures.length && failures[0]! < since) failures.shift();
  return failures.length >= MAX_FAILURES;
}
export const recordFailure = () => void failures.push(Date.now());
export const clearFailures = () => void failures.splice(0);
