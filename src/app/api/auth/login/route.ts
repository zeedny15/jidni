import { z } from "zod";
import { clearFailures, recordFailure, throttled, verifyOwner } from "@/server/auth";
import { signIn } from "@/server/auth/cookie";
import { AppError } from "@/server/errors";
import { body, route } from "@/server/http";

export const POST = route(
  async ({ req }) => {
    const { password } = await body(req, z.object({ password: z.string().max(200) }));
    if (throttled()) {
      throw new AppError(429, "throttled", "Terlalu banyak percobaan. Coba lagi dalam 15 menit.", "Too many attempts. Try again in 15 minutes.");
    }
    if (!(await verifyOwner(password))) {
      recordFailure();
      throw new AppError(401, "wrong_password", "Kata sandi tidak cocok.", "That password is not right.");
    }
    clearFailures();
    return signIn(req);
  },
  { public: true },
);
