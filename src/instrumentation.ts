/** Runs once when the server starts: work that a restart cut off continues. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { bootRunner } = await import("./server/pipeline/runner");
  await bootRunner().catch((error) => console.error("[jarvis] could not resume jobs", error));
}
