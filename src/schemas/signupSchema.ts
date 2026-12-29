import { z } from "zod";

export const usernameValidation = z
  .string()
  .min(3, { message: "Username must be at least 3 characters" })
  .max(10, { message: "Username shouldn't be more than 10 characters" })
  .regex(/^[a-zA-Z0-9_]+$/, {
    message: "Username must not contain special character",
  });

export const signupSchema = z.object({
  username: usernameValidation,
  email: z.email({ message: "Please enter a valid email address" }),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters" }),
});

export const chooseUsernameSchema = signupSchema.pick({ username: true });

export const googleSignupSchema = chooseUsernameSchema.extend({
  token: z.string().min(1).max(1000),
});
