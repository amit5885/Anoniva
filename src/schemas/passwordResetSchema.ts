import { z } from "zod";
import { signupSchema } from "@/schemas/signupSchema";

export const forgotPasswordSchema = signupSchema.pick({ email: true });

export const newPasswordSchema = signupSchema.pick({ password: true });

export const resetPasswordSchema = newPasswordSchema.extend({
  token: z.string().min(1).max(100),
});
