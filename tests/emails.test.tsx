import { render } from "react-email";
import { expect, it } from "vitest";
import VerificationEmail from "../emails/VerificationEmail";
import { EMAIL_FROM } from "@/lib/site";

it("sends the code and link under the site's name", async () => {
  const verifyUrl = "https://example.com/verify/alice";
  const text = await render(
    <VerificationEmail username="alice" otp="123456" verifyUrl={verifyUrl} />,
    { plainText: true },
  );
  expect(EMAIL_FROM).toMatch(/^ANONIVA </);
  for (const part of ["ANONIVA", "alice", "123456", verifyUrl]) {
    expect(text).toContain(part);
  }
});
