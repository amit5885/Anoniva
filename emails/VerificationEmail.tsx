import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "react-email";
import { SITE_NAME } from "@/lib/site";

const fontFamily = "Figtree, Verdana, sans-serif";
const text = { fontSize: "16px", lineHeight: "1.5" };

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
    <Html lang="en" dir="ltr">
      <Head>
        <title>{`Your ${SITE_NAME} verification code`}</title>
      </Head>
      <Preview>{`Here's your verification code: ${otp}`}</Preview>
      <Body style={{ backgroundColor: "#ffbdd8", fontFamily, margin: 0 }}>
        <Container style={{ padding: "32px 16px" }}>
          <Section
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "14px",
              color: "#1f1235",
              padding: "28px",
            }}
          >
            <Text style={{ ...text, fontSize: "20px", fontWeight: 800 }}>
              {SITE_NAME}
            </Text>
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
            <Button
              href={verifyUrl}
              style={{
                backgroundColor: "#1f1235",
                borderRadius: "14px",
                color: "#ffffff",
                fontWeight: 700,
                padding: "14px 22px",
              }}
            >
              Enter your code
            </Button>
            <Text style={text}>
              If you did not request this code, please ignore this email.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
