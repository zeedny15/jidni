import { z } from "zod";
import { changePassword, recordFailure, throttled, verifyOwner } from "@/server/auth";
import { signIn } from "@/server/auth/cookie";
import { AppError } from "@/server/errors";
import { body, route } from "@/server/http";

export const POST = route(async ({ req }) => {
  const { current, next } = await body(req, z.object({ current: z.string().max(200), next: z.string().min(8).max(200) }));
  if (throttled() || !(await verifyOwner(current))) {
    recordFailure();
    throw new AppError(403, "wrong_password", "Kata sandi saat ini tidak cocok.", "The current password is not right.");
  }
  await changePassword(next);
  return signIn(req);
});
