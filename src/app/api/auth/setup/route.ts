import { z } from "zod";
import { claimOwnership } from "@/server/auth";
import { signIn } from "@/server/auth/cookie";
import { AppError } from "@/server/errors";
import { body, route } from "@/server/http";

const Input = z.object({ name: z.string().trim().min(1).max(60), password: z.string().min(8).max(200) });

/** Works once: the first person to open a new installation becomes its owner. */
export const POST = route(
  async ({ req }) => {
    const { name, password } = await body(req, Input);
    if (!(await claimOwnership(name, password))) {
      throw new AppError(409, "claimed", "JARVIS ini sudah memiliki pemilik. Silakan masuk.", "This JARVIS already has an owner. Please sign in.");
    }
    return signIn(req);
  },
  { public: true },
);
