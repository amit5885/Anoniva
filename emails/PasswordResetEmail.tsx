import { Button, Heading, Text } from "react-email";
import { SITE_NAME } from "@/lib/site";
import EmailLayout, { button, text } from "./EmailLayout";

interface PasswordResetEmailProps {
  username: string;
  resetUrl: string;
  minutesValid: number;
}

export default function PasswordResetEmail({
  username,
  resetUrl,
  minutesValid,
}: PasswordResetEmailProps) {
  return (
    <EmailLayout
      title={`Reset your ${SITE_NAME} password`}
      preview="Use this link to choose a new password"
    >
      <Heading as="h2">Hello {username},</Heading>
      <Text style={text}>
        Someone asked to reset your password. If it was you, choose a new one
        here:
      </Text>
      <Button href={resetUrl} style={button}>
        Choose a new password
      </Button>
      <Text style={text}>
        The link works once, for {minutesValid} minutes.
      </Text>
      <Text style={text}>
        If you did not ask for this, ignore this email. Your password stays the
        same.
      </Text>
    </EmailLayout>
  );
}
