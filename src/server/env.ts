import path from "node:path";

const read = (name: string) => process.env[name]?.trim() || undefined;

/** Every environment variable JARVIS understands. Nothing here reaches the browser. */
export const env = {
  get dataDir() {
    return path.resolve(/* turbopackIgnore: true */ read("JARVIS_DATA_DIR") ?? "data");
  },
  get secret() {
    return read("JARVIS_SECRET");
  },
  get databaseUrl() {
    return read("DATABASE_URL");
  },
  get databaseSsl() {
    return read("DATABASE_SSL") !== "off";
  },
  get anthropicKey() {
    return read("ANTHROPIC_API_KEY");
  },
  get geminiKey() {
    return read("GEMINI_API_KEY");
  },
  get geminiBaseUrl() {
    return read("GEMINI_BASE_URL") ?? "https://generativelanguage.googleapis.com/v1beta";
  },
  get voyageKey() {
    return read("VOYAGE_API_KEY");
  },
  get openaiKey() {
    return read("OPENAI_API_KEY");
  },
  get openaiBaseUrl() {
    return read("OPENAI_BASE_URL") ?? "https://api.openai.com/v1";
  },
  get elevenlabsKey() {
    return read("ELEVENLABS_API_KEY");
  },
  get elevenlabsVoice() {
    return read("ELEVENLABS_VOICE_ID");
  },
  get embeddingsModelPath() {
    return read("JARVIS_EMBEDDINGS_PATH");
  },
  get embeddingsModel() {
    return read("JARVIS_EMBEDDINGS_MODEL") ?? "Xenova/multilingual-e5-small";
  },
  get s3() {
    const bucket = read("S3_BUCKET");
    if (!bucket) return undefined;
    return {
      bucket,
      region: read("S3_REGION") ?? "auto",
      endpoint: read("S3_ENDPOINT"),
      accessKeyId: read("S3_ACCESS_KEY_ID"),
      secretAccessKey: read("S3_SECRET_ACCESS_KEY"),
    };
  },
  get maxUploadBytes() {
    return Number(read("JARVIS_MAX_UPLOAD_MB") ?? 200) * 1024 * 1024;
  },
};
