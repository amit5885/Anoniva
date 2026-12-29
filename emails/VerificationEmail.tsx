import { Button, Heading, Text } from "react-email";
import { SITE_NAME } from "@/lib/site";
import EmailLayout, { button, text } from "./EmailLayout";

interface VerificationEmailProps {
  username: string;
  otp: string;
  verifyUrl: string;
}

export default function VerificationEmail({
  username,
  otp,
  verifyUrl,
}: VerificationEmailProps) {
  return (
    <EmailLayout
      title={`Your ${SITE_NAME} verification code`}
      preview={`Here's your verification code: ${otp}`}
    >
      <Heading as="h2">Hello {username},</Heading>
      <Text style={text}>
        Thank you for registering. Use this code to finish creating your
        account:
      </Text>
      <Text
        style={{
          backgroundColor: "#ffe666",
          borderRadius: "6px",
          fontSize: "32px",
          fontWeight: 800,
          letterSpacing: "6px",
          lineHeight: "1.2",
          padding: "16px",
          textAlign: "center",
        }}
      >
        {otp}
      </Text>
      <Button href={verifyUrl} style={button}>
        Enter your code
      </Button>
      <Text style={text}>
        If you did not request this code, please ignore this email.
      </Text>
    </EmailLayout>
  );
}
