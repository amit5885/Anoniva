import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import PublicReplies from "@/components/PublicReplies";
import SendMessageForm from "@/components/SendMessageForm";
import { Button } from "@/components/ui/button";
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
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-5 py-4 md:px-8">
        <Logo />
        <Link
          href="/signup"
          className="py-2 font-bold underline underline-offset-4"
        >
          Get your own
        </Link>
      </header>
      <main className="grow">
        <div className="mx-auto max-w-5xl px-5 pt-4 pb-12 md:px-8 md:pt-8 md:pb-16">
          <h1 className="mb-7 max-w-2xl text-4xl leading-none font-extrabold tracking-tight wrap-anywhere md:text-6xl">
            Send @{profile.username} an anonymous message
          </h1>
          <SendMessageForm username={profile.username} />
        </div>
        <PublicReplies username={profile.username} firstPage={firstPage} />
      </main>
      <footer className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 bg-card px-5 py-8 text-card-foreground">
        <p className="font-heading text-xl font-bold">
          Want anonymous messages too?
        </p>
        <Button asChild>
          <Link href="/signup">Create your page</Link>
        </Button>
      </footer>
    </div>
  );
}
