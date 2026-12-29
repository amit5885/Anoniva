import { decode, encode } from "next-auth/jwt";

// A separate key, so this token can't be used as a login or the other way round.
const SALT = "google-signup";
const LIFETIME_SECONDS = 15 * 60;

const secret = () => process.env.NEXTAUTH_SECRET ?? "";

/** Proof that Google confirmed this email, kept while a username is chosen. */
export function createGoogleSignupToken(email: string): Promise<string> {
  return encode({
    token: { email },
    secret: secret(),
    salt: SALT,
    maxAge: LIFETIME_SECONDS,
  });
}

/** Returns the confirmed email, or null if the token is not valid. */
export async function readGoogleSignupToken(
  token: string,
): Promise<string | null> {
  try {
    const payload = await decode({ token, secret: secret(), salt: SALT });
    return payload?.email ?? null;
  } catch {
    return null;
  }
}
