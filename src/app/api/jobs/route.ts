import { route } from "@/server/http";
import { listJobs } from "@/server/pipeline/runner";

export const GET = route(async ({ query }) => {
  const jobs = await listJobs(60);
  const documentId = query.get("document");
  return documentId ? jobs.filter((j) => j.documentId === documentId) : jobs;
});
