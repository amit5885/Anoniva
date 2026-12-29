import {
  Body,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
} from "react-email";
import { SITE_NAME } from "@/lib/site";

const fontFamily = "Figtree, Verdana, sans-serif";

export const text = { fontSize: "16px", lineHeight: "1.5" };

export const button = {
  backgroundColor: "#1f1235",
  borderRadius: "14px",
  color: "#ffffff",
  fontWeight: 700,
  padding: "14px 22px",
};

interface EmailLayoutProps {
  title: string;
  preview: string;
  children: React.ReactNode;
}

export default function EmailLayout({
  title,
  preview,
  children,
}: EmailLayoutProps) {
  return (
    <Html lang="en" dir="ltr">
      <Head>
        <title>{title}</title>
      </Head>
      <Preview>{preview}</Preview>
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
            {children}
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
