export const SITE_NAME = "ANONIVA";
export const SITE_URL = "https://anoniva.amitrana.com.np";
export const EMAIL_FROM = `${SITE_NAME} <noreply@amitrana.com.np>`;

/**
 * Base URL for links we send out. Never build this from the request's Host
 * header: a forged one would put an attacker's domain in our emails.
 */
export function getBaseUrl(): string {
  if (process.env.NEXTAUTH_URL) {
    return new URL(process.env.NEXTAUTH_URL).origin;
  }
  return process.env.NODE_ENV === "production"
    ? SITE_URL
    : "http://localhost:3000";
}
