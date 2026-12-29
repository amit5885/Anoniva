import { Head, Heading, Html, Preview, Section, Text } from "react-email";
import { SITE_NAME } from "@/lib/site";

interface ReportEmailProps {
  reportId: string;
  reason: string;
  recipientUsername: string;
  sentAt: Date;
  content: string;
}

export default function ReportEmail({
  reportId,
  reason,
  recipientUsername,
  sentAt,
  content,
}: ReportEmailProps) {
  return (
    <Html lang="en" dir="ltr">
      <Head>
        <title>Message reported</title>
      </Head>
      <Preview>{`Reason: ${reason}`}</Preview>
      <Section>
        <Heading as="h2">A message was reported on {SITE_NAME}</Heading>
        <Text>Reason: {reason}</Text>
        <Text>Reported by: @{recipientUsername}</Text>
        <Text>Message sent: {sentAt.toUTCString()}</Text>
        <Text>Message:</Text>
        <Text style={{ borderLeft: "3px solid #ccc", paddingLeft: "12px" }}>
          {content}
        </Text>
        <Text>Report ID: {reportId}</Text>
      </Section>
    </Html>
  );
}
