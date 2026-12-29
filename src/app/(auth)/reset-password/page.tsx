import type { Metadata } from "next";
import ResetPasswordForm from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The address holds the reset token, so it must not be passed on.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  return (
    <>
      <h1 className="text-5xl leading-none font-extrabold tracking-tight">
        Choose a new password
      </h1>
      <p className="mt-3 mb-7 text-lg">
        You&apos;ll be logged out on every device.
      </p>
      <ResetPasswordForm token={typeof token === "string" ? token : ""} />
    </>
  );
}
