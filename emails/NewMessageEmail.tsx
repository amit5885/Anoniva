import { Button, Heading, Text } from "react-email";
import EmailLayout, { button, text } from "./EmailLayout";

interface NewMessageEmailProps {
  username: string;
  inboxUrl: string;
}

export default function NewMessageEmail({
  username,
  inboxUrl,
}: NewMessageEmailProps) {
  return (
    <EmailLayout
      title="You have a new anonymous message"
      preview="Open your inbox to read it"
    >
      <Heading as="h2">Hello {username},</Heading>
      <Text style={text}>Someone sent you an anonymous message.</Text>
      <Button href={inboxUrl} style={button}>
        Open your inbox
      </Button>
      <Text style={text}>
        We won&apos;t email you again until you open your inbox. You can turn
        these emails off there.
      </Text>
    </EmailLayout>
  );
}
