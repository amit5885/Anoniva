"use client";
import { useState } from "react";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import type { PublicReplyPage } from "@/lib/publicReplies";

// Fixed time zone, so the server and the browser print the same date.
const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

const SLIP_STYLES = [
  "-rotate-1 bg-lemon",
  "rotate-1 bg-sky",
  "-rotate-1 bg-mint",
];

type PublicRepliesProps = {
  username: string;
  firstPage: PublicReplyPage;
};

const PublicReplies = ({ username, firstPage }: PublicRepliesProps) => {
  const [replies, setReplies] = useState(firstPage.replies);
  const [hasMore, setHasMore] = useState(firstPage.hasMore);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  if (replies.length === 0) {
    return null;
  }

  const showMore = async () => {
    setIsLoading(true);
    try {
      const { data } = await axios.get<PublicReplyPage>("/api/public-replies", {
        params: { username, before: replies[replies.length - 1].repliedAt },
      });
      setReplies((previous) => [...previous, ...data.replies]);
      setHasMore(data.hasMore);
    } catch {
      toast({
        title: "Error",
        description: "Failed to load more replies",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="overflow-x-clip bg-ink py-10 text-white md:py-14">
      <div className="mx-auto max-w-5xl px-5 md:px-8">
        <h2 className="mb-6 text-3xl font-extrabold wrap-anywhere md:text-4xl">
          Answered by @{username}
        </h2>
        <div className="grid items-start gap-x-8 gap-y-7 md:grid-cols-2">
          {replies.map(({ content, reply, repliedAt }, index) => (
            <article key={repliedAt} className="min-w-0 wrap-anywhere">
              <p
                className={`rounded-md p-5 font-heading text-xl leading-snug font-bold text-ink ${SLIP_STYLES[index % SLIP_STYLES.length]}`}
              >
                {content}
              </p>
              <div className="ml-6 rounded-b-lg bg-white/15 px-5 pt-5 pb-4">
                <p className="whitespace-pre-wrap">{reply}</p>
                <p className="mt-2 text-sm text-white/80">
                  {dateFormat.format(new Date(repliedAt))}
                </p>
              </div>
            </article>
          ))}
        </div>
        {hasMore && (
          <div className="mt-8 flex justify-center">
            <Button
              variant="outline"
              className="border-white"
              disabled={isLoading}
              onClick={showMore}
            >
              {isLoading && <Loader2 className="animate-spin" />}
              Show more
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default PublicReplies;
