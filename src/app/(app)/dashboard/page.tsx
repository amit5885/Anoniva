"use client";
import { Copy } from "lucide-react";
import { useSession } from "next-auth/react";
import MessageList from "@/components/MessageList";
import MessageSettings from "@/components/MessageSettings";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

function DashboardPage() {
  const { data: session, status } = useSession();
  const { toast } = useToast();

  if (!session?.user) {
    return (
      <main className="px-5 py-24 text-center text-xl font-semibold">
        {status === "loading" ? "Loading…" : "Please log in"}
      </main>
    );
  }

  // Safe to use window: there is no session during server rendering.
  const profileUrl = `${window.location.origin}/u/${session.user.username}`;

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(profileUrl);
      toast({ title: "Link copied" });
    } catch {
      toast({
        title: "Couldn't copy the link",
        description: "Select it and copy it yourself.",
        variant: "destructive",
      });
    }
  };

  return (
    <main className="container mx-auto px-5 pt-4 pb-16 md:px-6 md:pt-6">
      <h1 className="mb-6 text-4xl leading-none font-extrabold tracking-tight md:text-6xl">
        Your messages
      </h1>
      <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8">
        <aside className="grid gap-4">
          <section className="rounded-xl bg-card p-5 text-card-foreground">
            <h2 className="mb-2 text-xl font-bold">Your link</h2>
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 grow basis-40 font-semibold wrap-anywhere">
                {profileUrl.replace(/^https?:\/\//, "")}
              </p>
              <Button onClick={copyToClipboard}>
                <Copy />
                Copy
              </Button>
            </div>
          </section>
          <MessageSettings />
        </aside>
        <MessageList />
      </div>
    </main>
  );
}

export default DashboardPage;
