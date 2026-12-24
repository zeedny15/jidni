import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll } from "vitest";

// Every test file gets its own data folder, so nothing touches a real library.
const dir = mkdtempSync(path.join(os.tmpdir(), "jarvis-test-"));
process.env.JARVIS_DATA_DIR = dir;
for (const name of ["ANTHROPIC_API_KEY", "VOYAGE_API_KEY", "OPENAI_API_KEY", "ELEVENLABS_API_KEY", "DATABASE_URL", "S3_BUCKET"]) delete process.env[name];
afterAll(() => rmSync(dir, { recursive: true, force: true }));
