import { route } from "@/server/http";
import { pagesOf } from "@/server/library";

export const GET = route<{ id: string }>(async ({ params }) => pagesOf(params.id));
