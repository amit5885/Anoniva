import { z } from "zod";

/**
 * Start of the login error for an account whose email isn't verified. The
 * username follows, so the log-in page can open the right verify page.
 */
export const NOT_VERIFIED = "NotVerified:";

export const signinSchema = z.object({
  identifier: z.string(),
  password: z.string(),
});
