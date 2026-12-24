import { translator } from "@/lib/i18n";
import { route } from "@/server/http";
import { restoreVersion } from "@/server/library";

export const POST = route<{ id: string }>(async ({ params, lang }) => ({ artifactId: await restoreVersion(params.id, translator(lang)("Sebelum versi dipulihkan", "Before restoring a version")) }));
