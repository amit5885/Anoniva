import type { Metadata } from "next";
import Link from "next/link";
import ChooseUsernameForm from "@/components/ChooseUsernameForm";
import { readGoogleSignupToken } from "@/lib/googleSignup";

export const metadata: Metadata = {
  title: "Choose your username",
  // The address holds the signup token, so it must not be passed on.
  referrer: "no-referrer",
};

export default async function ChooseUsernamePage({
  searchParams,
}: PageProps<"/choose-username">) {
  const { token } = await searchParams;
  const email =
    typeof token === "string" ? await readGoogleSignupToken(token) : null;

  if (typeof token !== "string" || !email) {
    return (
      <>
        <h1 className="text-5xl leading-none font-extrabold tracking-tight">
          Please try again
        </h1>
        <p className="mt-3 text-lg">
          This page only works for 15 minutes.{" "}
          <Link
            href="/signin"
            className="font-bold underline underline-offset-4"
          >
            Log in with Google again
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-5xl leading-none font-extrabold tracking-tight">
        Make your page
      </h1>
      <p className="mt-3 mb-7 text-lg wrap-anywhere">
        Pick a username for <strong>{email}</strong>.
      </p>
      <ChooseUsernameForm token={token} email={email} />
    </>
  );
}
