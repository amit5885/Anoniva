import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PublicReplies from "@/components/PublicReplies";
import SendMessageForm from "@/components/SendMessageForm";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import dbConnect from "@/lib/dbconnect";
import { findProfile, getPublicReplies } from "@/lib/publicReplies";

// Never cached, so a removed reply is gone on the next page load.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `@${decodeURIComponent(username)}`,
    // Messages can mention real people, so keep profiles out of search engines.
    robots: { index: false, follow: false },
    alternates: { canonical: null },
  };
}

export default async function UserPage({ params }: Props) {
  const { username } = await params;

  await dbConnect();
  const profile = await findProfile(decodeURIComponent(username));
  if (!profile) {
    notFound();
  }
  const firstPage = await getPublicReplies(profile._id);

  return (
    <div className="container mx-auto my-8 p-6 bg-card text-card-foreground rounded-xl max-w-4xl">
      <h1 className="text-4xl font-bold text-center mb-6 tracking-tight text-primary">
        Public Profile Link
      </h1>

      <SendMessageForm username={profile.username} />
      <PublicReplies username={profile.username} firstPage={firstPage} />

      <Separator className="my-6" />
      <div className="text-center">
        <div className="mb-4">Get Your Message Board</div>
        <Link href={"/signup"}>
          <Button>Create Your Account</Button>
        </Link>
      </div>
    </div>
  );
}
