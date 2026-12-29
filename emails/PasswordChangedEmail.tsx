import { Button, Heading, Text } from "react-email";
import { SITE_NAME } from "@/lib/site";
import EmailLayout, { button, text } from "./EmailLayout";

interface PasswordChangedEmailProps {
  username: string;
  forgotUrl: string;
}

export default function PasswordChangedEmail({
  username,
  forgotUrl,
}: PasswordChangedEmailProps) {
  return (
    <EmailLayout
      title={`Your ${SITE_NAME} password was changed`}
      preview="You were logged out on every device"
    >
      <Heading as="h2">Hello {username},</Heading>
      <Text style={text}>
        Your password was changed, and you were logged out on every device. Log
        in again with the new password.
      </Text>
      <Text style={text}>
        If this wasn&apos;t you, reset your password now. Someone may also be
        able to read your email, so change that password too.
      </Text>
      <Button href={forgotUrl} style={button}>
        Reset your password
      </Button>
    </EmailLayout>
  );
}
